#!/usr/bin/env node
/**
 * ArkTS API 声明文件导出结构普查（只读测量脚本）。
 *
 * 用 TypeScript 编译器 API 解析给定根目录下的全部 *.d.ts / *.d.ets 文件，
 * 统计模块顶层声明的导出形态（修饰符导出、export 列表、默认导出、再导出、
 * 命名空间体内的 export 列表）、未被任何导出引用的模块私有声明、顶层命名空间
 * 与文件名的关系、由文件路径推导输出路径时的重名、名称映射为 C++ 标识符时的
 * 保留与冲突情况。脚本只读取被扫描文件，不执行、不修改它们。
 *
 * 用法:
 *   node export_census.js <typescript 模块目录> <输出 JSON> <标签>=<根目录> [<标签>=<根目录> ...]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const USAGE = 'Usage: node export_census.js <typescript-module-dir> <output.json> <label>=<root-dir> [...]';
const argv = process.argv.slice(2);
if (argv.length < 3) {
    console.error(USAGE);
    process.exit(2);
}
const ts = require(path.resolve(argv[0]));
const outPath = path.resolve(argv[1]);
const roots = argv.slice(2).map(arg => {
    const i = arg.indexOf('=');
    if (i <= 0) {
        console.error('Bad root argument: ' + arg + '\n' + USAGE);
        process.exit(2);
    }
    return { label: arg.slice(0, i), dir: path.resolve(arg.slice(i + 1)) };
});

// C++ 关键字（ISO/IEC 14882:2020 第 5.1.2 节 lex.key 列表，含备选表示），与 census_dts.js 相同。
const CPP_KEYWORDS = new Set((
    'alignas alignof and and_eq asm atomic_cancel atomic_commit atomic_noexcept auto bitand bitor bool break ' +
    'case catch char char8_t char16_t char32_t class compl concept const consteval constexpr constinit ' +
    'const_cast continue co_await co_return co_yield decltype default delete do double dynamic_cast else enum ' +
    'explicit export extern false float for friend goto if inline int long mutable namespace new noexcept not ' +
    'not_eq nullptr operator or or_eq private protected public reflexpr register reinterpret_cast requires ' +
    'return short signed sizeof static static_assert static_cast struct switch synchronized template this ' +
    'thread_local throw true try typedef typeid typename union unsigned using virtual void volatile wchar_t ' +
    'while xor xor_eq'
).split(' '));
// C++ 标识符的字符集（第 2.11 节 lex.name）。
const IDENT_START = /^[A-Za-z_]$/;
const IDENT_CHAR = /^[A-Za-z0-9_]$/;
const IDENT_OK = /^[A-Za-z_][A-Za-z0-9_]*$/;
const RESERVED = /^_[A-Z]/;
const RUNTIME_VALUE_KINDS = ['class', 'function', 'variable'];

function has(list, key) {
    return Object.prototype.hasOwnProperty.call(list, key);
}
function inc(obj, key, n) {
    if (!has(obj, key)) Object.defineProperty(obj, key, { value: 0, enumerable: true, writable: true });
    obj[key] += (n === undefined ? 1 : n);
}
function push(list, text, cap) {
    if (list.length < cap) list.push(text);
}

function walk(dir, out) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, ent.name);
        if (ent.isDirectory()) walk(p, out);
        else if (/\.d\.(ts|ets)$/.test(ent.name) && ent.isFile()) out.push(p);
    }
}

function stmtKind(node) {
    if (ts.isFunctionDeclaration(node)) return 'function';
    if (ts.isClassDeclaration(node)) return 'class';
    if (ts.isInterfaceDeclaration(node)) return 'interface';
    if (ts.isEnumDeclaration(node)) return 'enum';
    if (ts.isTypeAliasDeclaration(node)) return 'typeAlias';
    if (ts.isModuleDeclaration(node)) return 'namespace';
    if (ts.isVariableStatement(node)) return 'variable';
    return ts.SyntaxKind[node.kind];
}

function parse(file) {
    const text = fs.readFileSync(file, 'utf8');
    const isEts = file.endsWith('.d.ets');
    const scriptKind = isEts && ts.ScriptKind.ETS !== undefined ? ts.ScriptKind.ETS : ts.ScriptKind.TS;
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, scriptKind);
    ts.bindSourceFile(sf, {});
    return sf;
}

// 顶层声明名称 → 形态集合与到达方式计数。同名声明归为一项。
// 到达方式：default（默认导出）、modifier（export 修饰符）、topList（文件顶层 export 列表）、
// innerList（命名空间体内的 export 列表）。
const VIA_KINDS = ['default', 'modifier', 'topList', 'innerList'];
function topLevels(sf) {
    const map = new Map();
    const add = (name, kind, via) => {
        let e = map.get(name);
        if (!e) {
            e = { kinds: {}, via: {} };
            map.set(name, e);
        }
        inc(e.kinds, kind);
        if (via) inc(e.via, via);
    };
    for (const st of sf.statements) {
        const mods = ts.canHaveModifiers(st) ? (ts.getModifiers(st) || []) : [];
        const via = mods.some(m => m.kind === ts.SyntaxKind.DefaultKeyword) ? 'default'
            : mods.some(m => m.kind === ts.SyntaxKind.ExportKeyword) ? 'modifier' : null;
        switch (stmtKind(st)) {
            case 'function':
            case 'class':
            case 'interface':
            case 'enum':
            case 'typeAlias':
                add(st.name.text, stmtKind(st), via);
                break;
            case 'namespace':
                add(st.name.text, 'namespace', via);
                break;
            case 'variable':
                for (const d of st.declarationList.declarations) {
                    if (ts.isIdentifier(d.name)) add(d.name.text, 'variable', via);
                    else add('<pattern>', 'variable', via);
                }
                break;
            default:
                break;
        }
    }
    return map;
}

// 由文件相对路径推导的输出路径分段：@a.b.c.d.ts → a/b/c；其余文件 → 目录/文件名。各段去掉前导 @。
function derivedSegments(rel) {
    const base = path.basename(rel).replace(/\.d\.(ts|ets)$/, '');
    const dir = path.dirname(rel);
    const segs = base.startsWith('@') ? base.slice(1).split('.') : (dir === '.' ? [] : dir.split('/')).concat([base]);
    return segs.map(s => (s.startsWith('@') ? s.slice(1) : s));
}

// 名称映射规则示意：非法字符逐个替换为 _u 加 4 位十六进制码元，与关键字同名的追加下划线。
function cppName(nm) {
    let out = '';
    for (const ch of nm) out += IDENT_CHAR.test(ch) ? ch : '_u' + ch.codePointAt(0).toString(16).padStart(4, '0');
    if (!IDENT_START.test(nm[0])) out = '_' + out;
    return CPP_KEYWORDS.has(out) ? out + '_' : out;
}

function scan(root) {
    const files = [];
    walk(root, files);
    files.sort();
    const r = {
        files: files.length,
        fileCategories: {}, etsTopLevelStatementKinds: {}, etsFilesWithStruct: 0,
        etsFilesWithParseErrors: 0, tsFilesWithParseErrors: 0,
        exampleEtsFilesWithStruct: [], exampleFilesWithParseErrors: [],
        filesWithDefaultExport: 0, filesWithoutDefaultExport: 0,
        defaultExportKinds: {}, exampleDefaultExportWithoutTopLevelDeclaration: [],
        namedExportElements: 0, innerNamedExportElements: 0, reExportElements: 0, exportStar: 0, exportEquals: 0,
        namespaceExportDeclaration: 0, importDeclarations: 0, importTypeOnly: 0,
        topLevelDefaultExported: {}, topLevelNamedExported: {}, topLevelViaNamespaceExportList: {}, topLevelModulePrivate: {},
        namedExportedRuntimeValues: { inFilesWithDefault: {}, inFilesWithoutDefault: {} },
        exampleNamedExportedRuntimeValueInFilesWithDefault: [],
        exampleModulePrivate: [], modulePrivateFiles: 0,
        mergedTopLevelNames: 0, mergedKindPairs: {},
        topNamespacePerFile: {}, liftGroup: 0, liftGroupNameEqualsLastSegment: 0, liftGroupDifferentNameFiles: [],
        liftGroupWithOtherReachableTopLevel: 0, liftGroupWithOtherFiles: [], liftGroupMemberNameCollisions: 0, exampleLiftCollisions: [],
        nonLiftNamespaceFiles: [],
        derivedPathExactDuplicates: [], derivedPathCiCollisions: [], invalidPathSegments: [],
        nameStartsWithReserved: 0, nameContainsDoubleUnderscore: 0,
        nameWithDollar: 0, nameWithOtherChars: 0, nameWithSpecialCharsOutsideStructFiles: 0,
        exampleWithDollar: [], exampleOtherChars: [], exampleSpecialCharsOutsideStructFiles: [],
        keywordCollisions: 0, exampleKeywordCollisions: [],
        escapeCollisions: 0, exampleEscapeCollisions: [],
        interfaces: { total: 0, propertyOnly: 0, withMethods: 0, withOtherMembers: 0 },
        classes: { total: 0, withConstructor: 0 },
        genericDeclarations: { interface: 0, class: 0, typeAlias: 0 },
        typeLiterals: { total: 0 },
        enumMemberInitializers: {}, exampleNonLiteralEnumInitializers: [],
        importSpecifiers: {
            relative: 0, relativeResolvedInRoot: 0, relativeUnresolvedInRoot: 0, relativeOutsideRoot: 0,
            bareModule: 0, bareModuleResolvedInRoot: 0, bareModuleUnresolvedInRoot: 0, bareOther: 0,
            exampleRelativeOutsideRoot: [], exampleBareModuleUnresolvedInRoot: [], exampleBareOther: [],
        },
        enumConstants: {
            members: 0, number: 0, string: 0, noInitializer: 0, unresolved: 0, nonInteger: 0,
            beyondInt32: 0, beyondInt64: 0, negative: 0,
            enumsAllMembersResolved: 0, enumsPartiallyResolved: 0, enumsNoMemberResolved: 0,
            exampleNoInitializer: [], exampleUnresolved: [], exampleNonInteger: [], exampleBeyondInt32: [],
        },
    };
    const byPathExact = new Map();
    const byPathCi = new Map();
    const fileSet = new Set(files.map(f => path.resolve(f)));
    for (const file of files) {
        const sf = parse(file);
        const rel = path.relative(root, file).split(path.sep).join('/');
        const base = path.basename(rel);
        const isEts = base.endsWith('.d.ets');
        const parseErrors = sf.parseDiagnostics ? sf.parseDiagnostics.length : 0;
        if (parseErrors) {
            if (isEts) r.etsFilesWithParseErrors++; else r.tsFilesWithParseErrors++;
            push(r.exampleFilesWithParseErrors, rel + ' (' + parseErrors + ')', 20);
        }
        // 文件类别：@<组>.<名称> 归入 @<组>.*，@internal 目录单列，其余归入 other
        const cat = base.startsWith('@') && base.indexOf('.') > 0 ? base.slice(0, base.indexOf('.')) + '.*'
            : rel.startsWith('@internal/') ? '@internal/*' : 'other';
        inc(r.fileCategories, cat + (isEts ? ' [.d.ets]' : ' [.d.ts]'));
        let fileHasStruct = false;
        if (isEts) {
            const scanStruct = n => {
                if (ts.SyntaxKind[n.kind] === 'StructDeclaration') fileHasStruct = true;
                ts.forEachChild(n, scanStruct);
            };
            scanStruct(sf);
            if (fileHasStruct) {
                r.etsFilesWithStruct++;
                push(r.exampleEtsFilesWithStruct, rel, 80);
            }
            for (const st of sf.statements) inc(r.etsTopLevelStatementKinds, stmtKind(st));
        }

        const tl = topLevels(sf);

        // import 模块说明符的解析形态：相对说明符按文件所在目录解析，以 @ 开头的模块名按根目录解析
        const fromDir = path.dirname(file);
        const candidates = base => [base + '.d.ts', base + '.d.ets', path.join(base, 'index.d.ts')];
        for (const st of sf.statements) {
            if (!ts.isImportDeclaration(st) || !st.moduleSpecifier || !ts.isStringLiteral(st.moduleSpecifier)) continue;
            const spec = st.moduleSpecifier.text;
            const imp = r.importSpecifiers;
            const base = spec.startsWith('.') ? path.resolve(fromDir, spec) : path.resolve(root, spec);
            const inside = !path.relative(root, base).split(path.sep)[0].startsWith('..') && !path.isAbsolute(path.relative(root, base));
            const hit = candidates(base).find(c => fileSet.has(path.resolve(c)));
            if (spec.startsWith('.')) {
                imp.relative++;
                if (hit) imp.relativeResolvedInRoot++;
                else if (inside) imp.relativeUnresolvedInRoot++;
                else {
                    imp.relativeOutsideRoot++;
                    push(imp.exampleRelativeOutsideRoot, rel + ' -> ' + spec, 12);
                }
            } else if (/^@[A-Za-z0-9_-]+\./.test(spec)) {
                imp.bareModule++;
                if (hit) imp.bareModuleResolvedInRoot++;
                else {
                    imp.bareModuleUnresolvedInRoot++;
                    push(imp.exampleBareModuleUnresolvedInRoot, rel + ' -> ' + spec, 12);
                }
            } else {
                imp.bareOther++;
                push(imp.exampleBareOther, rel + ' -> ' + spec, 12);
            }
        }

        // 顶层导出形态
        let defName = null;
        for (const st of sf.statements) {
            if (ts.isImportDeclaration(st)) {
                r.importDeclarations++;
                if (st.importClause && st.importClause.isTypeOnly) r.importTypeOnly++;
            } else if (ts.isExportAssignment(st)) {
                if (st.isExportEquals) r.exportEquals++;
                else if (ts.isIdentifier(st.expression)) {
                    defName = st.expression.text;
                    const e = tl.get(defName);
                    inc(r.defaultExportKinds, e ? Object.keys(e.kinds).join('+') : '<unresolved>');
                    if (!e) push(r.exampleDefaultExportWithoutTopLevelDeclaration, rel + ': ' + defName, 12);
                    else inc(e.via, 'default');
                } else {
                    defName = '<inline>';
                    inc(r.defaultExportKinds, '<inline>');
                }
            } else if (ts.isNamespaceExportDeclaration(st)) {
                r.namespaceExportDeclaration++;
            } else if (ts.isExportDeclaration(st)) {
                if (!st.exportClause) r.exportStar++;
                else if (ts.isNamedExports(st.exportClause)) {
                    for (const el of st.exportClause.elements) {
                        if (st.moduleSpecifier) r.reExportElements++;
                        else {
                            r.namedExportElements++;
                            const e = tl.get((el.propertyName || el.name).text);
                            if (e) inc(e.via, 'topList');
                        }
                    }
                }
            }
        }
        // 命名空间体内的 export { … } 列表：把同名顶层声明纳入该命名空间
        const innerExports = n => {
            if (ts.isModuleDeclaration(n) && n.body && ts.isModuleBlock(n.body)) {
                for (const st of n.body.statements) {
                    if (ts.isExportDeclaration(st) && st.exportClause && ts.isNamedExports(st.exportClause) && !st.moduleSpecifier) {
                        for (const el of st.exportClause.elements) {
                            r.innerNamedExportElements++;
                            const e = tl.get((el.propertyName || el.name).text);
                            if (e) inc(e.via, 'innerList');
                        }
                    }
                }
            }
            ts.forEachChild(n, innerExports);
        };
        innerExports(sf);
        const reachable = e => VIA_KINDS.some(v => e.via[v] > 0);
        const hasDefault = defName !== null || [...tl.values()].some(e => e.via.default > 0);
        if (hasDefault) r.filesWithDefaultExport++; else r.filesWithoutDefaultExport++;

        // 顶层声明：默认导出 / 模块具名导出 / 经命名空间体内 export 列表到达 / 模块私有
        let hasModulePrivate = false;
        for (const [name, e] of tl) {
            if (Object.keys(e.kinds).length > 1) {
                r.mergedTopLevelNames++;
                inc(r.mergedKindPairs, Object.keys(e.kinds).sort().join('+'));
            }
            let target;
            if (!reachable(e)) {
                target = r.topLevelModulePrivate;
                hasModulePrivate = true;
                push(r.exampleModulePrivate, rel + ': ' + name + ' (' + Object.keys(e.kinds).join('+') + ')', 40);
            } else if (e.via.default > 0) {
                target = r.topLevelDefaultExported;
            } else if (e.via.modifier > 0 || e.via.topList > 0) {
                target = r.topLevelNamedExported;
                for (const k of RUNTIME_VALUE_KINDS) {
                    if (e.kinds[k]) inc(hasDefault ? r.namedExportedRuntimeValues.inFilesWithDefault : r.namedExportedRuntimeValues.inFilesWithoutDefault, k, e.kinds[k]);
                }
                if (hasDefault) {
                    for (const k of RUNTIME_VALUE_KINDS) {
                        if (e.kinds[k]) push(r.exampleNamedExportedRuntimeValueInFilesWithDefault, rel + ': ' + name + ' (' + k + ')', 12);
                    }
                }
            } else {
                target = r.topLevelViaNamespaceExportList;
            }
            for (const k of Object.keys(e.kinds)) inc(target, k, e.kinds[k]);
        }
        if (hasModulePrivate) r.modulePrivateFiles++;

        // 顶层命名空间与文件名末段
        const topNs = sf.statements.filter(st => ts.isModuleDeclaration(st) && ts.isIdentifier(st.name)).map(st => st.name.text);
        inc(r.topNamespacePerFile, topNs.length === 0 ? '0' : topNs.length === 1 ? '1' : '2+');
        const stem = base.replace(/\.d\.(ts|ets)$/, '');
        const last = stem.split('.').pop();
        // 文件恰有一个顶层命名空间且可经导出到达时，称该文件属于"单命名空间组"
        const nsEntry = tl.get(topNs[0]);
        if (topNs.length === 1 && nsEntry && reachable(nsEntry)) {
            r.liftGroup++;
            if (topNs[0] === last) r.liftGroupNameEqualsLastSegment++;
            else push(r.liftGroupDifferentNameFiles, rel + ' -> ' + topNs[0], 40);
            const others = [...tl].filter(([n, oe]) => n !== topNs[0] && reachable(oe) && !(oe.via.innerList > 0));
            if (others.length) {
                r.liftGroupWithOtherReachableTopLevel++;
                push(r.liftGroupWithOtherFiles, rel + ' -> ' + others.map(([n, oe]) => Object.keys(oe.kinds).join('+') + ' ' + n).join(', '), 12);
                const memberNames = new Set();
                const directNs = sf.statements.filter(st => ts.isModuleDeclaration(st) && st.name.text === topNs[0] && st.body && ts.isModuleBlock(st.body));
                for (const st of directNs) {
                    for (const m of st.body.statements) {
                        if (m.name && ts.isIdentifier(m.name)) memberNames.add(m.name.text);
                        if (ts.isExportDeclaration(m) && m.exportClause && ts.isNamedExports(m.exportClause)) {
                            for (const el of m.exportClause.elements) memberNames.add(el.name.text);
                        }
                    }
                }
                for (const [n] of others) {
                    if (memberNames.has(n)) {
                        r.liftGroupMemberNameCollisions++;
                        push(r.exampleLiftCollisions, rel + ': ' + n, 20);
                    }
                }
            }
        } else if (topNs.length) {
            push(r.nonLiftNamespaceFiles, rel + ' -> ' + topNs.join(','), 40);
        }

        // 由文件路径推导的输出路径
        const segs = derivedSegments(rel);
        for (const b of segs) if (!IDENT_OK.test(b)) push(r.invalidPathSegments, rel + ' -> ' + b, 20);
        const p = segs.join('::');
        if (byPathExact.has(p) && byPathExact.get(p) !== rel) push(r.derivedPathExactDuplicates, byPathExact.get(p) + ' | ' + rel, 20);
        else byPathExact.set(p, rel);
        const plc = p.toLowerCase();
        if (byPathCi.has(plc) && byPathCi.get(plc) !== rel) push(r.derivedPathCiCollisions, byPathCi.get(plc) + ' | ' + rel, 20);
        else byPathCi.set(plc, rel);

        // 全部声明名称：字符特征、关键字同名、按映射规则在所属作用域内的冲突
        const scopes = new Map(); // 容器节点 → Map<映射后名称, 原名集合>
        const isContainer = n => ts.isModuleDeclaration(n) || ts.isClassDeclaration(n) || ts.isInterfaceDeclaration(n) || ts.isTypeLiteralNode(n);
        const scopeOfNode = node => {
            let n = node.parent;
            while (n && !isContainer(n)) n = n.parent;
            return n || sf;
        };
        const visit = node => {
            const isDecl = ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node)
                || ts.isEnumDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isModuleDeclaration(node)
                || ts.isPropertyDeclaration(node) || ts.isPropertySignature(node) || ts.isMethodDeclaration(node)
                || ts.isMethodSignature(node) || ts.isEnumMember(node) || ts.isParameter(node) || ts.isVariableDeclaration(node)
                || ts.isGetAccessor(node) || ts.isSetAccessor(node);
            // 接口、类、类型别名的成员构成与类型参数
            if (ts.isInterfaceDeclaration(node)) {
                r.interfaces.total++;
                let props = 0, methods = 0, others = 0;
                for (const m of node.members) {
                    if (ts.isPropertySignature(m)) props++;
                    else if (ts.isMethodSignature(m)) methods++;
                    else others++;
                }
                if (others === 0 && methods === 0) r.interfaces.propertyOnly++;
                if (methods > 0) r.interfaces.withMethods++;
                if (others > 0) r.interfaces.withOtherMembers++;
                if (node.typeParameters && node.typeParameters.length) r.genericDeclarations.interface++;
            } else if (ts.isClassDeclaration(node)) {
                r.classes.total++;
                if (node.members.some(m => ts.isConstructorDeclaration(m))) r.classes.withConstructor++;
                if (node.typeParameters && node.typeParameters.length) r.genericDeclarations.class++;
            } else if (ts.isTypeAliasDeclaration(node)) {
                if (node.typeParameters && node.typeParameters.length) r.genericDeclarations.typeAlias++;
            } else if (ts.isTypeLiteralNode(node)) {
                r.typeLiterals.total++;
            }
            // 枚举成员初始化式形态
            if (ts.isEnumDeclaration(node)) {
                for (const m of node.members) {
                    const init = m.initializer;
                    const kind = !init ? 'none' : ts.isStringLiteral(init) ? 'string'
                        : ts.isNumericLiteral(init) ? 'number' : ts.isPrefixUnaryExpression(init) ? 'prefixUnaryExpression'
                            : ts.isBinaryExpression(init) ? 'binaryExpression' : ts.isIdentifier(init) ? 'identifierReference' : 'otherExpression';
                    inc(r.enumMemberInitializers, kind);
                    if (kind === 'binaryExpression' || kind === 'identifierReference') {
                        push(r.exampleNonLiteralEnumInitializers, rel + ': ' + node.name.text + '.' + m.name.text + ' = ' + init.getText(sf).slice(0, 60), 12);
                    }
                }
            }
            if (!(isDecl && node.name && ts.isIdentifier(node.name))) {
                ts.forEachChild(node, visit);
                return;
            }
            const nm = node.name.text;
            if (RESERVED.test(nm)) r.nameStartsWithReserved++;
            if (nm.includes('__')) r.nameContainsDoubleUnderscore++;
            if (CPP_KEYWORDS.has(nm)) {
                r.keywordCollisions++;
                push(r.exampleKeywordCollisions, rel + ': ' + nm, 20);
            }
            if (!IDENT_OK.test(nm)) {
                if (nm.includes('$')) {
                    r.nameWithDollar++;
                    push(r.exampleWithDollar, rel + ': ' + nm, 12);
                } else {
                    r.nameWithOtherChars++;
                    push(r.exampleOtherChars, rel + ': ' + nm, 12);
                }
                if (!fileHasStruct) {
                    r.nameWithSpecialCharsOutsideStructFiles++;
                    push(r.exampleSpecialCharsOutsideStructFiles, rel + ': ' + nm, 12);
                }
            }
            if (!ts.isParameter(node)) {
                const scope = scopeOfNode(node);
                let m = scopes.get(scope);
                if (!m) {
                    m = new Map();
                    scopes.set(scope, m);
                }
                const esc = cppName(nm);
                if (!m.has(esc)) m.set(esc, new Set());
                m.get(esc).add(nm);
            }
            ts.forEachChild(node, visit);
        };
        visit(sf);
        for (const [, m] of scopes) {
            for (const [esc, orig] of m) {
                if (orig.size > 1) {
                    r.escapeCollisions++;
                    push(r.exampleEscapeCollisions, rel + ': ' + esc + ' <- ' + [...orig].join(', '), 20);
                }
            }
        }
    }
    // 枚举成员的常量值：以单个程序覆盖全部输入文件，向类型检查器逐个求值
    const program = ts.createProgram(files, { noLib: true, target: ts.ScriptTarget.ES2020, skipLibCheck: true });
    const checker = program.getTypeChecker();
    for (const sf of program.getSourceFiles()) {
        if (!fileSet.has(path.resolve(sf.fileName))) continue;
        if (sf.parseDiagnostics && sf.parseDiagnostics.length) continue;
        const visitEnum = n => {
            if (ts.isEnumDeclaration(n)) {
                let resolved = 0;
                for (const m of n.members) {
                    const ec = r.enumConstants;
                    const cv = checker.getConstantValue(m);
                    const where = path.basename(sf.fileName) + ': ' + n.name.text + '.' + m.name.text;
                    ec.members++;
                    if (cv === undefined) {
                        if (!m.initializer) {
                            ec.noInitializer++;
                            push(ec.exampleNoInitializer, where, 12);
                        } else {
                            ec.unresolved++;
                            push(ec.exampleUnresolved, where + ' = ' + m.initializer.getText(sf).slice(0, 50), 12);
                        }
                        continue;
                    }
                    resolved++;
                    if (typeof cv === 'string') {
                        ec.string++;
                        continue;
                    }
                    ec.number++;
                    if (!Number.isInteger(cv)) {
                        ec.nonInteger++;
                        push(ec.exampleNonInteger, where + ' = ' + cv, 12);
                    } else if (cv > 2147483647 || cv < -2147483648) {
                        if (Math.abs(cv) <= 9223372036854775807) ec.beyondInt32++;
                        else ec.beyondInt64++;
                        push(ec.exampleBeyondInt32, where + ' = ' + cv, 12);
                    }
                    if (cv < 0) ec.negative++;
                }
                if (resolved === n.members.length) r.enumConstants.enumsAllMembersResolved++;
                else if (resolved > 0) r.enumConstants.enumsPartiallyResolved++;
                else r.enumConstants.enumsNoMemberResolved++;
            }
            ts.forEachChild(n, visitEnum);
        };
        visitEnum(sf);
    }
    return r;
}

const result = { tool: 'export_census.js', typescriptVersion: ts.version, generatedAt: new Date().toISOString(), roots: {} };
for (const root of roots) {
    result.roots[root.label] = scan(root.dir);
}
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log('wrote ' + outPath);
