#!/usr/bin/env node
/**
 * ArkTS API 声明文件普查（只读测量脚本）。
 *
 * 用 TypeScript 编译器 API 解析给定根目录下的全部 *.d.ts / *.d.ets 文件，
 * 把声明种类、类型节点种类、JSDoc 标签、异步写法、重载形态、与 C++ 关键字
 * 同名的标识符等聚合计数写入一个 JSON。脚本只读取被扫描文件，不执行、
 * 不修改它们。
 *
 * 用法:
 *   node census_dts.js <typescript 模块目录> <输出 JSON> <标签>=<根目录> [<标签>=<根目录> ...]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const USAGE = 'Usage: node census_dts.js <typescript-module-dir> <output.json> <label>=<root-dir> [...]';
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

// 计入统计的类型节点语法种类。
const TYPE_KIND_NAMES = [
    'TypePredicate', 'TypeReference', 'FunctionType', 'ConstructorType', 'TypeQuery', 'TypeLiteral',
    'ArrayType', 'TupleType', 'OptionalType', 'UnionType', 'IntersectionType', 'ConditionalType',
    'InferType', 'ParenthesizedType', 'ThisType', 'TypeOperator', 'IndexedAccessType', 'MappedType',
    'LiteralType', 'NamedTupleMember', 'TemplateLiteralType', 'RestType', 'ImportType', 'ReadonlyType',
    'NumberKeyword', 'StringKeyword', 'BooleanKeyword', 'BigIntKeyword', 'ObjectKeyword', 'SymbolKeyword',
    'UndefinedKeyword', 'NullKeyword', 'AnyKeyword', 'UnknownKeyword', 'NeverKeyword', 'VoidKeyword',
];
const TYPE_KINDS = new Set(TYPE_KIND_NAMES.map(n => ts.SyntaxKind[n]).filter(v => v !== undefined));

// HLE src/dtsparser/analysis.js 的 serializeType() 中有专门分支的语法种类。
const HLE_HANDLED_TYPE_KINDS = new Set([
    'NumberKeyword', 'StringKeyword', 'BooleanKeyword', 'BigIntKeyword', 'ObjectKeyword', 'SymbolKeyword',
    'VoidKeyword', 'UndefinedKeyword', 'AnyKeyword', 'UnknownKeyword', 'NeverKeyword', 'TypeReference',
    'LiteralType', 'FunctionType', 'ArrayType', 'OptionalType', 'UnionType', 'IntersectionType',
    'ParenthesizedType', 'TupleType', 'TypeLiteral',
]);

// C++ 关键字（ISO/IEC 14882:2020 第 5.1.2 节 lex.key 列表，含备选表示）。
const CPP_KEYWORDS = new Set((
    'alignas alignof and and_eq asm atomic_cancel atomic_commit atomic_noexcept auto bitand bitor bool break ' +
    'case catch char char8_t char16_t char32_t class compl concept const consteval constexpr constinit ' +
    'const_cast continue co_await co_return co_yield decltype default delete do double dynamic_cast else enum ' +
    'explicit export extern false float for friend goto if inline int long mutable namespace new noexcept not ' +
    'not_eq nullptr operator or or_eq private protected public reflexpr register reinterpret_cast requires ' +
    'return short signed sizeof static static_assert static_cast struct switch synchronized template this ' +
    'thread_local throw true try typedef typeid typename union unsigned using virtual void volatile wchar_t ' +
    'while xor xor_eq').split(' '));

const FUNCTION_LIKE = new Set([
    'FunctionDeclaration', 'MethodDeclaration', 'MethodSignature', 'Constructor', 'CallSignature',
    'ConstructSignature',
]);
const TRACKED_TAGS = ['systemapi', 'permission', 'deprecated', 'form', 'crossplatform', 'atomicservice',
    'StageModelOnly', 'useinstead', 'default', 'since'];

// 计数表以名称为键；constructor、__proto__ 这类名称不能落到对象原型上。
function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
}

function inc(map, key, n) {
    const k = String(key);
    if (!hasOwn(map, k)) {
        Object.defineProperty(map, k, { value: 0, writable: true, enumerable: true, configurable: true });
    }
    map[k] += (n === undefined ? 1 : n);
}

function sorted(map) {
    return Object.fromEntries(Object.entries(map).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)));
}

// SyntaxKind 中的 First*/Last* 标记与真实种类同值，数字转名称时取第一个非标记名称。
const KIND_NAMES = (() => {
    const names = [];
    for (const key of Object.keys(ts.SyntaxKind)) {
        const v = ts.SyntaxKind[key];
        if (typeof v === 'number' && names[v] === undefined && !/^(First|Last)/.test(key)) {
            names[v] = key;
        }
    }
    return names;
})();

function kindName(node) {
    return KIND_NAMES[node.kind] || String(node.kind);
}

// 字面量类型（如 null）内部的字面量节点与类型节点同值，不计入类型节点。
function isTypeNodeKind(node) {
    if (!TYPE_KINDS.has(node.kind)) {
        return false;
    }
    const p = node.parent;
    return !(p && ts.isLiteralTypeNode(p) && p.literal === node);
}

function newRoleMap() {
    const m = {};
    for (const role of ['namespace', 'interface', 'class', 'enum', 'enumMember', 'function', 'method',
        'constructor', 'property', 'parameter', 'typeAlias', 'variable']) {
        m[role] = {};
    }
    return m;
}

function newStats() {
    return {
        files: 0,
        bytes: 0,
        lines: 0,
        dts: 0,
        dets: 0,
        parseErrorFiles: 0,
        parseErrors: 0,
        declarations: {},
        structure: {
            topLevelNamespaceNames: new Set(),
            namespaceMaxDepth: 0,
            declareClasses: 0,
            abstractClasses: 0,
            interfaceExtends: 0,
            interfaceMultiExtends: 0,
            classHeritage: 0,
            constVariables: 0,
            importDeclarations: 0,
            importModuleSpecifiers: new Set(),
            exportStar: 0,
            exportNamed: 0,
            exportDefault: 0,
            exportEquals: 0,
            indexSignatures: 0,
        },
        typeNodesAll: {},
        typeNodesRoot: {},
        typeNodesNotHandledByHle: {},
        paramTypeRoots: {},
        returnTypeRoots: {},
        propertyTypeRoots: {},
        typeRefs: {},
        typeRefArity: {},
        typeOperatorOperators: {},
        enumMembers: {},
        enums: {
            total: 0, declare: 0, constEnum: 0, numeric: 0, string: 0, mixed: 0, uninitialized: 0,
            empty: 0, otherInitializer: 0,
        },
        functions: {
            total: 0, byKind: {}, returnsPromise: 0, hasAsyncCallbackParam: 0, hasCallbackParam: 0,
            promiseAndAsyncCallback: 0, withOptionalParam: 0, withUnionParam: 0, withLiteralUnionParam: 0,
            withTypeParameters: 0, static: 0, paramCountMax: 0, returnTypeUnion: 0,
        },
        overloads: {
            overloadedNames: 0, extraSignatures: 0, maxSignaturesPerName: 0,
            groupsWithIdenticalParamLists: 0, groupsMixingPromiseAndAsyncCallback: 0,
        },
        names: { total: 0, cppKeyword: 0, cppKeywordByName: {}, dollar: 0, nonAscii: 0 },
        cppKeywordExamples: {},
        jsdocTags: {},
        jsdocTagsByNodeKind: {},
        jsdocSinceHistogram: {},
        jsdocSyscap: {},
        jsdocPermissionCount: 0,
        taggedDeclarations: {},
        perFile: [],
    };
}

function walk(dir, out) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, ent.name);
        if (ent.isDirectory()) {
            walk(p, out);
        } else if (ent.isFile() && (ent.name.endsWith('.d.ts') || ent.name.endsWith('.d.ets'))) {
            out.push(p);
        }
    }
}

function tagCommentText(tag) {
    const c = tag.comment;
    if (typeof c === 'string') {
        return c;
    }
    if (Array.isArray(c)) {
        return c.map(x => x.text).join('');
    }
    return '';
}

function censusFile(file, scope) {
    const st = scope.stats;
    const text = fs.readFileSync(file, 'utf8');
    const isEts = file.endsWith('.d.ets');
    const scriptKind = isEts && ts.ScriptKind.ETS !== undefined ? ts.ScriptKind.ETS : ts.ScriptKind.TS;
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, scriptKind);
    ts.bindSourceFile(sf, {});

    st.files++;
    if (isEts) {
        st.dets++;
    } else {
        st.dts++;
    }
    st.bytes += Buffer.byteLength(text, 'utf8');
    st.lines += sf.text.split('\n').length;
    const parseErrors = sf.parseDiagnostics ? sf.parseDiagnostics.length : 0;
    if (parseErrors > 0) {
        st.parseErrorFiles++;
    }
    st.parseErrors += parseErrors;

    const rel = path.relative(scope.dir, file).split(path.sep).join('/');
    const containers = [];
    const overloadGroups = new Map();
    const promiseNames = new Set();
    const asyncCallbackNames = new Set();
    let declarations = 0;
    let signatures = 0;
    let namespaceDepth = 0;

    function decl(kind) {
        inc(st.declarations, kind);
        declarations++;
    }

    function checkName(nameNode, role) {
        if (!nameNode) {
            return;
        }
        let name;
        if (ts.isIdentifier(nameNode) || ts.isStringLiteral(nameNode)) {
            name = nameNode.text;
        } else if (ts.isPrivateIdentifier(nameNode)) {
            name = nameNode.text;
        } else {
            name = nameNode.getText(sf);
        }
        st.names.total++;
        if (name.indexOf('$') >= 0) {
            st.names.dollar++;
        }
        if (/[^\x00-\x7F]/.test(name)) {
            st.names.nonAscii++;
        }
        if (CPP_KEYWORDS.has(name)) {
            st.names.cppKeyword++;
            inc(st.names.cppKeywordByName, name);
            if (!hasOwn(st.cppKeywordExamples, name)) {
                st.cppKeywordExamples[name] = { role, where: rel + ': ' + containers.concat(name).join('.') };
            }
        }
    }

    function nodeTags(node) {
        const tags = [];
        for (const doc of node.jsDoc || []) {
            for (const tag of doc.tags || []) {
                tags.push(tag);
                const name = tag.tagName.text;
                inc(st.jsdocTags, name);
                if (!hasOwn(st.jsdocTagsByNodeKind, name)) {
                    st.jsdocTagsByNodeKind[name] = {};
                }
                inc(st.jsdocTagsByNodeKind[name], kindName(node));
                if (name === 'since') {
                    inc(st.jsdocSinceHistogram, tagCommentText(tag).trim().split(/\s+/)[0] || '');
                } else if (name === 'syscap') {
                    inc(st.jsdocSyscap, tagCommentText(tag).trim().split(/\s+/)[0] || '');
                } else if (name === 'permission') {
                    st.jsdocPermissionCount++;
                }
            }
        }
        return tags;
    }

    function recordTags(node, role) {
        const tags = nodeTags(node);
        for (const tag of tags) {
            const name = tag.tagName.text;
            if (TRACKED_TAGS.indexOf(name) >= 0) {
                if (!hasOwn(st.taggedDeclarations, name)) {
                    st.taggedDeclarations[name] = {};
                }
                inc(st.taggedDeclarations[name], role);
            }
        }
        return tags;
    }

    function recordTypeRef(node) {
        const n = node.typeName;
        const name = ts.isQualifiedName(n) ? n.left.getText(sf) + '.' + n.right.text : n.text;
        inc(st.typeRefs, name);
        inc(st.typeRefArity, String(node.typeArguments ? node.typeArguments.length : 0));
    }

    function recordTypeNode(node, parentIsType) {
        const name = kindName(node);
        inc(st.typeNodesAll, name);
        if (!parentIsType) {
            inc(st.typeNodesRoot, name);
        }
        if (!HLE_HANDLED_TYPE_KINDS.has(name)) {
            inc(st.typeNodesNotHandledByHle, name);
        }
        if (ts.isTypeReferenceNode(node)) {
            recordTypeRef(node);
        }
        if (ts.isTypeOperatorNode(node)) {
            inc(st.typeOperatorOperators, node.operator);
        }
    }

    function recordSlot(slot, typeNode) {
        if (typeNode) {
            inc(slot, kindName(typeNode));
        } else {
            inc(slot, '(none)');
        }
    }

    function classifyEnum(node) {
        const e = st.enums;
        e.total++;
        const mods = node.modifiers || [];
        if (mods.some(m => m.kind === ts.SyntaxKind.DeclareKeyword)) {
            e.declare++;
        }
        if (mods.some(m => m.kind === ts.SyntaxKind.ConstKeyword)) {
            e.constEnum++;
        }
        let numeric = 0;
        let str = 0;
        let none = 0;
        let other = 0;
        for (const m of node.members) {
            inc(st.enumMembers, m.initializer ? kindName(m.initializer) : '(none)');
            const init = m.initializer;
            if (!init) {
                none++;
            } else if (ts.isNumericLiteral(init)) {
                numeric++;
            } else if (ts.isStringLiteral(init)) {
                str++;
            } else if (ts.isPrefixUnaryExpression(init) && ts.isNumericLiteral(init.operand)) {
                numeric++;
            } else {
                other++;
            }
        }
        if (node.members.length === 0) {
            e.empty++;
        } else if (other > 0) {
            e.otherInitializer++;
        } else if (numeric > 0 && str > 0) {
            e.mixed++;
        } else if (numeric > 0) {
            e.numeric++;
        } else if (str > 0) {
            e.string++;
        } else {
            e.uninitialized++;
        }
    }

    function censusFunction(node) {
        const fn = st.functions;
        const role = kindName(node) === 'Constructor' ? 'constructor'
            : kindName(node) === 'MethodSignature' || kindName(node) === 'MethodDeclaration' ? 'method'
                : 'function';
        recordTags(node, role);
        // 方法名只在签名处出现，这里计入名称统计（函数声明在 visit 中已计）。
        if (node.name && role === 'method') {
            checkName(node.name, 'method');
        }
        fn.total++;
        inc(fn.byKind, kindName(node));
        signatures++;
        const params = node.parameters || [];
        const typeTexts = [];
        let hasAsyncCb = false;
        let hasCb = false;
        let hasUnion = false;
        let hasLiteralUnion = false;
        let hasOptional = false;
        for (const p of params) {
            const t = p.type;
            const tt = t ? t.getText(sf).replace(/\s+/g, ' ') : '';
            typeTexts.push(tt);
            recordSlot(st.paramTypeRoots, t);
            checkName(p.name, 'parameter');
            if (/^AsyncCallback\s*</.test(tt)) {
                hasAsyncCb = true;
            }
            if ((t && ts.isFunctionTypeNode(t)) || /^Callback\s*</.test(tt)) {
                hasCb = true;
            }
            if (t && ts.isUnionTypeNode(t)) {
                hasUnion = true;
                if (t.types.every(x => ts.isLiteralTypeNode(x))) {
                    hasLiteralUnion = true;
                }
            }
            if (p.questionToken) {
                hasOptional = true;
            }
        }
        const rt = node.type;
        const rtt = rt ? rt.getText(sf).replace(/\s+/g, ' ') : '';
        const isPromise = /^Promise\s*</.test(rtt);
        recordSlot(st.returnTypeRoots, rt);
        if (isPromise) {
            fn.returnsPromise++;
        }
        if (hasAsyncCb) {
            fn.hasAsyncCallbackParam++;
        }
        if (hasCb) {
            fn.hasCallbackParam++;
        }
        if (isPromise && hasAsyncCb) {
            fn.promiseAndAsyncCallback++;
        }
        if (hasOptional) {
            fn.withOptionalParam++;
        }
        if (hasUnion) {
            fn.withUnionParam++;
        }
        if (hasLiteralUnion) {
            fn.withLiteralUnionParam++;
        }
        if (node.typeParameters && node.typeParameters.length > 0) {
            fn.withTypeParameters++;
        }
        if (node.modifiers && node.modifiers.some(m => m.kind === ts.SyntaxKind.StaticKeyword)) {
            fn.static++;
        }
        if (params.length > fn.paramCountMax) {
            fn.paramCountMax = params.length;
        }
        if (rt && ts.isUnionTypeNode(rt)) {
            fn.returnTypeUnion++;
        }
        if (role !== 'constructor') {
            const key = role + ' ' + containers.concat(node.name ? node.name.getText(sf) : '').join('.');
            if (!overloadGroups.has(key)) {
                overloadGroups.set(key, []);
            }
            overloadGroups.get(key).push({ params: typeTexts.join(';'), promise: isPromise, asyncCb: hasAsyncCb });
            if (isPromise) {
                promiseNames.add(key);
            }
            if (hasAsyncCb) {
                asyncCallbackNames.add(key);
            }
        }
    }

    function visit(node) {
        const name = kindName(node);
        if (isTypeNodeKind(node)) {
            recordTypeNode(node, !!(node.parent && isTypeNodeKind(node.parent)));
        }
        if (FUNCTION_LIKE.has(name)) {
            censusFunction(node);
        }
        if (ts.isModuleDeclaration(node)) {
            decl('namespace');
            recordTags(node, 'namespace');
            checkName(node.name, 'namespace');
            if (containers.length === 0) {
                st.structure.topLevelNamespaceNames.add(node.name.getText(sf));
            }
            containers.push(node.name.getText(sf));
            namespaceDepth = Math.max(namespaceDepth, containers.length);
            ts.forEachChild(node, visit);
            containers.pop();
            return;
        }
        if (ts.isInterfaceDeclaration(node)) {
            decl('interface');
            recordTags(node, 'interface');
            checkName(node.name, 'interface');
            const clauses = node.heritageClauses || [];
            if (clauses.length > 0) {
                st.structure.interfaceExtends++;
            }
            if (clauses.some(c => c.types.length > 1) || clauses.length > 1) {
                st.structure.interfaceMultiExtends++;
            }
            containers.push(node.name.text);
            ts.forEachChild(node, visit);
            containers.pop();
            return;
        }
        if (ts.isClassDeclaration(node)) {
            decl('class');
            recordTags(node, 'class');
            checkName(node.name, 'class');
            const mods = node.modifiers || [];
            if (mods.some(m => m.kind === ts.SyntaxKind.DeclareKeyword)) {
                st.structure.declareClasses++;
            }
            if (mods.some(m => m.kind === ts.SyntaxKind.AbstractKeyword)) {
                st.structure.abstractClasses++;
            }
            if ((node.heritageClauses || []).length > 0) {
                st.structure.classHeritage++;
            }
            containers.push(node.name ? node.name.text : '');
            ts.forEachChild(node, visit);
            containers.pop();
            return;
        }
        if (ts.isEnumDeclaration(node)) {
            decl('enum');
            recordTags(node, 'enum');
            checkName(node.name, 'enum');
            classifyEnum(node);
            for (const m of node.members) {
                checkName(m.name, 'enumMember');
                recordTags(m, 'enumMember');
            }
            return;
        }
        if (ts.isTypeAliasDeclaration(node)) {
            decl('typeAlias');
            recordTags(node, 'typeAlias');
            checkName(node.name, 'typeAlias');
        } else if (ts.isFunctionDeclaration(node)) {
            decl('function');
            checkName(node.name, 'function');
        } else if (ts.isVariableStatement(node)) {
            if (node.declarationList.flags & ts.NodeFlags.Const) {
                st.structure.constVariables++;
            }
            for (const d of node.declarationList.declarations) {
                decl('variable');
                recordTags(node, 'variable');
                checkName(d.name, 'variable');
            }
        } else if (ts.isPropertySignature(node) || ts.isPropertyDeclaration(node)) {
            decl('property');
            recordTags(node, 'property');
            checkName(node.name, 'property');
            recordSlot(st.propertyTypeRoots, node.type);
        } else if (ts.isGetAccessor(node) || ts.isSetAccessor(node)) {
            checkName(node.name, 'accessor');
        } else if (ts.isParameter(node) && !(node.parent && FUNCTION_LIKE.has(kindName(node.parent)))) {
            // 函数类型节点（回调形参）中的参数，不经 censusFunction 到达
            checkName(node.name, 'parameter');
        } else if (ts.isIndexSignatureDeclaration(node)) {
            st.structure.indexSignatures++;
        } else if (ts.isImportDeclaration(node)) {
            st.structure.importDeclarations++;
            if (node.moduleSpecifier) {
                st.structure.importModuleSpecifiers.add(node.moduleSpecifier.text);
            }
        } else if (ts.isExportDeclaration(node)) {
            if (!node.exportClause) {
                st.structure.exportStar++;
            } else {
                st.structure.exportNamed++;
            }
        } else if (ts.isExportAssignment(node)) {
            if (node.isExportEquals) {
                st.structure.exportEquals++;
            } else {
                st.structure.exportDefault++;
            }
        }
        ts.forEachChild(node, visit);
    }

    visit(sf);

    const ov = st.overloads;
    for (const [, sigs] of overloadGroups) {
        if (sigs.length > 1) {
            ov.overloadedNames++;
            ov.extraSignatures += sigs.length - 1;
            ov.maxSignaturesPerName = Math.max(ov.maxSignaturesPerName, sigs.length);
            if (new Set(sigs.map(s => s.params)).size < sigs.length) {
                ov.groupsWithIdenticalParamLists++;
            }
            if (sigs.some(s => s.promise) && sigs.some(s => s.asyncCb)) {
                ov.groupsMixingPromiseAndAsyncCallback++;
            }
        }
    }
    for (const key of promiseNames) {
        if (asyncCallbackNames.has(key)) {
            st.functions.namesWithPromiseAndAsyncCallbackVariants =
                (st.functions.namesWithPromiseAndAsyncCallbackVariants || 0) + 1;
        }
    }
    st.structure.namespaceMaxDepth = Math.max(st.structure.namespaceMaxDepth, namespaceDepth);
    st.perFile.push({ file: rel, bytes: Buffer.byteLength(text, 'utf8'), lines: sf.text.split('\n').length,
        declarations, signatures, parseErrors });
}

function cap(map, n) {
    return Object.fromEntries(Object.entries(map).slice(0, n));
}

function capNested(map, outerN, innerN) {
    const out = {};
    for (const [k, v] of Object.entries(map).slice(0, outerN)) {
        out[k] = cap(v, innerN);
    }
    return out;
}

function distribution(values) {
    if (values.length === 0) {
        return { n: 0 };
    }
    const v = values.slice().sort((a, b) => a - b);
    const q = p => v[Math.min(v.length - 1, Math.ceil(p * v.length) - 1)];
    return {
        n: v.length,
        min: v[0],
        median: q(0.5),
        p90: q(0.9),
        p95: q(0.95),
        max: v[v.length - 1],
        mean: Math.round(v.reduce((a, b) => a + b, 0) / v.length),
    };
}

function finishScope(scope) {
    const st = scope.stats;
    const s = st.structure;
    st.structure = Object.assign({}, s, {
        topLevelNamespaceNames: Array.from(s.topLevelNamespaceNames).sort(),
        importModuleSpecifiers: s.importModuleSpecifiers.size,
    });
    // 计数表按出现次数降序输出，便于阅读。
    for (const key of ['declarations', 'typeNodesAll', 'typeNodesRoot', 'typeNodesNotHandledByHle',
        'paramTypeRoots', 'returnTypeRoots', 'propertyTypeRoots', 'typeRefs', 'typeRefArity',
        'enumMembers', 'jsdocTags', 'jsdocSinceHistogram', 'jsdocSyscap']) {
        st[key] = sorted(st[key]);
    }
    st.typeOperatorOperators = sorted(Object.fromEntries(Object.entries(st.typeOperatorOperators)
        .map(([k, val]) => [ts.SyntaxKind[k], val])));
    st.names = Object.assign({}, st.names, { cppKeywordByName: sorted(st.names.cppKeywordByName) });
    for (const key of ['jsdocTagsByNodeKind', 'taggedDeclarations']) {
        const nested = {};
        for (const k of Object.keys(st[key])) {
            nested[k] = sorted(st[key][k]);
        }
        st[key] = nested;
    }
    // 长尾明细只保留前若干项，完整分布可重新运行脚本得到。
    st.typeRefs = cap(st.typeRefs, 150);
    st.jsdocTagsByNodeKind = capNested(st.jsdocTagsByNodeKind, 100, 12);
    st.perFileSummary = {
        bytes: distribution(st.perFile.map(f => f.bytes)),
        lines: distribution(st.perFile.map(f => f.lines)),
        declarations: distribution(st.perFile.map(f => f.declarations)),
        signatures: distribution(st.perFile.map(f => f.signatures)),
        largestByDeclarations: st.perFile.slice().sort((a, b) => b.declarations - a.declarations).slice(0, 10),
        withParseErrors: st.perFile.filter(f => f.parseErrors > 0).slice(0, 20),
    };
    return {
        root: scope.dir,
        files: st.files,
        dts: st.dts,
        dets: st.dets,
        bytes: st.bytes,
        lines: st.lines,
        parseErrorFiles: st.parseErrorFiles,
        parseErrors: st.parseErrors,
        declarations: st.declarations,
        structure: st.structure,
        typeNodesAll: st.typeNodesAll,
        typeNodesRoot: st.typeNodesRoot,
        typeNodesNotHandledByHle: st.typeNodesNotHandledByHle,
        paramTypeRoots: st.paramTypeRoots,
        returnTypeRoots: st.returnTypeRoots,
        propertyTypeRoots: st.propertyTypeRoots,
        typeRefs: st.typeRefs,
        typeRefArity: st.typeRefArity,
        typeOperatorOperators: st.typeOperatorOperators,
        enumMembers: st.enumMembers,
        enums: st.enums,
        functions: st.functions,
        overloads: st.overloads,
        names: st.names,
        cppKeywordExamples: st.cppKeywordExamples,
        jsdocTags: st.jsdocTags,
        jsdocTagsByNodeKind: st.jsdocTagsByNodeKind,
        jsdocSinceHistogram: st.jsdocSinceHistogram,
        jsdocSyscap: st.jsdocSyscap,
        jsdocPermissionCount: st.jsdocPermissionCount,
        taggedDeclarations: st.taggedDeclarations,
        perFileSummary: st.perFileSummary,
    };
}

const result = {
    tool: 'census_dts.js',
    typescript: { version: ts.version, moduleDir: path.resolve(argv[0]) },
    generatedAt: new Date().toISOString(),
    scopes: {},
};

for (const root of roots) {
    const files = [];
    if (fs.existsSync(root.dir)) {
        walk(root.dir, files);
    }
    const scope = { dir: root.dir, stats: newStats() };
    for (const f of files.sort()) {
        censusFile(f, scope);
    }
    result.scopes[root.label] = finishScope(scope);
    console.error(root.label + ': ' + files.length + ' files');
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(result, null, 1));
console.error('written: ' + outPath);
