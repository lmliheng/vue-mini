var Vue = (function (exports) {
    'use strict';

    /**
     * parse
     * 生成AST
     *
     * 再转化为js AST
     */
    function baseParse(content) {
        // 生成ParserContext
        const context = createParserContext(content);
        // 解析context
        const children = parseChildren(context, []);
        return createRoot(children);
    }
    function createParserContext(content) {
        return {
            source: content
        };
    }
    function createRoot(children) {
        return {
            type: NodeTypes.ROOT,
            children,
            loc: {}
        };
    }
    /**
     * @节点类型
     */
    var NodeTypes;
    (function (NodeTypes) {
        NodeTypes[NodeTypes["ROOT"] = 0] = "ROOT";
        NodeTypes[NodeTypes["ELEMENT"] = 1] = "ELEMENT";
        NodeTypes[NodeTypes["TEXT"] = 2] = "TEXT";
        NodeTypes[NodeTypes["COMMENT"] = 3] = "COMMENT";
        NodeTypes[NodeTypes["SIMPLE_EXPRESSION"] = 4] = "SIMPLE_EXPRESSION";
        NodeTypes[NodeTypes["INTERPOLATION"] = 5] = "INTERPOLATION";
        NodeTypes[NodeTypes["ATTRIBUTE"] = 6] = "ATTRIBUTE";
        NodeTypes[NodeTypes["DIRECTIVE"] = 7] = "DIRECTIVE";
        // containers
        NodeTypes[NodeTypes["COMPOUND_EXPRESSION"] = 8] = "COMPOUND_EXPRESSION";
        NodeTypes[NodeTypes["IF"] = 9] = "IF";
        NodeTypes[NodeTypes["IF_BRANCH"] = 10] = "IF_BRANCH";
        NodeTypes[NodeTypes["FOR"] = 11] = "FOR";
        NodeTypes[NodeTypes["TEXT_CALL"] = 12] = "TEXT_CALL";
        // codegen
        NodeTypes[NodeTypes["VNODE_CALL"] = 13] = "VNODE_CALL";
        NodeTypes[NodeTypes["JS_CALL_EXPRESSION"] = 14] = "JS_CALL_EXPRESSION";
        NodeTypes[NodeTypes["JS_OBJECT_EXPRESSION"] = 15] = "JS_OBJECT_EXPRESSION";
        NodeTypes[NodeTypes["JS_PROPERTY"] = 16] = "JS_PROPERTY";
        NodeTypes[NodeTypes["JS_ARRAY_EXPRESSION"] = 17] = "JS_ARRAY_EXPRESSION";
        NodeTypes[NodeTypes["JS_FUNCTION_EXPRESSION"] = 18] = "JS_FUNCTION_EXPRESSION";
        NodeTypes[NodeTypes["JS_CONDITIONAL_EXPRESSION"] = 19] = "JS_CONDITIONAL_EXPRESSION";
        NodeTypes[NodeTypes["JS_CACHE_EXPRESSION"] = 20] = "JS_CACHE_EXPRESSION";
        // ssr codegen
        NodeTypes[NodeTypes["JS_BLOCK_STATEMENT"] = 21] = "JS_BLOCK_STATEMENT";
        NodeTypes[NodeTypes["JS_TEMPLATE_LITERAL"] = 22] = "JS_TEMPLATE_LITERAL";
        NodeTypes[NodeTypes["JS_IF_STATEMENT"] = 23] = "JS_IF_STATEMENT";
        NodeTypes[NodeTypes["JS_ASSIGNMENT_EXPRESSION"] = 24] = "JS_ASSIGNMENT_EXPRESSION";
        NodeTypes[NodeTypes["JS_SEQUENCE_EXPRESSION"] = 25] = "JS_SEQUENCE_EXPRESSION";
        NodeTypes[NodeTypes["JS_RETURN_STATEMENT"] = 26] = "JS_RETURN_STATEMENT";
    })(NodeTypes || (NodeTypes = {}));
    var ElementTypes;
    (function (ElementTypes) {
        ElementTypes[ElementTypes["ELEMENT"] = 0] = "ELEMENT";
        ElementTypes[ElementTypes["COMPONENT"] = 1] = "COMPONENT";
        // 插槽
        ElementTypes[ElementTypes["SLOT"] = 2] = "SLOT";
        //template
        ElementTypes[ElementTypes["TEMPLATE"] = 3] = "TEMPLATE";
    })(ElementTypes || (ElementTypes = {}));
    var TagType;
    (function (TagType) {
        TagType[TagType["Start"] = 0] = "Start";
        TagType[TagType["End"] = 1] = "End";
    })(TagType || (TagType = {}));
    /**
     * 对标签处理的入口函数
     * 有parseChildren和parseTag函数
     */
    // NOTE: context: ParserContext
    function parseElement(context, ancestors) {
        const element = parseTag(context, TagType.Start);
        ancestors.push(element);
        const children = parseChildren(context, ancestors);
        ancestors.pop();
        element.children = children;
        if (startWithEndTagOpen(context.source, element.tag)) {
            parseTag(context, TagType.End);
        }
        // 处理完后返回element
        return element;
    }
    /**
     * 解析标签
     */
    function parseTag(context, type) {
        // NOTE： 这个正则表达式是什么意思
        const match = /^<\/?([a-z][^\r\n\t\f />]*)/i.exec(context.source);
        const tag = match[1];
        advanceBy(context, match[0].length);
        // 处理指令
        advanceSpaces(context);
        let props = parseAttributes(context, type);
        // 结束标签
        let isSelfClosing = startWith(context.source, '/>');
        advanceBy(context, isSelfClosing ? 2 : 1);
        let tagType = ElementTypes.ELEMENT;
        return {
            type: NodeTypes.ELEMENT,
            tag,
            tagType,
            // 属性的解析 这里面包括指令
            props
        };
    }
    /**
     * 核心函数
     */
    function parseChildren(context, ancestors) {
        const nodes = [];
        //NOTE : 这个while做了什么
        while (!isEnd(context, ancestors)) {
            const s = context.source;
            let node;
            if (startWith(s, '{{')) { // 处理插值表达式
                node = parseInterpolation(context);
            }
            else if (s[0] === '<') {
                if (/[a-z]/i.test(s[1])) {
                    node = parseElement(context, ancestors);
                }
            }
            // 如果node不存在，那么tokens是文本节点
            if (!node) {
                node = parseText(context);
            }
            pushNode(nodes, node);
        }
        return nodes;
    }
    /**
     * @advanceBy
     * 起到一种状态的转变，在多个函数里使用，表示context.source的不断截短
     * 对context的source属性 从numberofcharacters到末尾的索引截取
     */
    function advanceBy(context, numberOfCharacters) {
        const { source } = context;
        context.source = source.slice(numberOfCharacters);
    }
    /**
     * @处理div和v-if中间的空格
     */
    function advanceSpaces(context) {
        const match = /^[\t\r\n\f ]+/.exec(context.source);
        if (match) {
            advanceBy(context, match[0].length);
        }
    }
    /**
     * @解析props
     */
    function parseAttributes(context, type) {
        // 解析后的props
        let props = [];
        // 属性名
        const attributeNames = new Set();
        while (context.source.length > 0 &&
            !startWith(context.source, '>') &&
            !startWith(context.source, '/>')) {
            const attr = parseAttribute(context, attributeNames);
            if (type === TagType.Start) {
                props.push(attr);
            }
            advanceSpaces(context);
        }
        return props;
    }
    /**
     * @解析props
     */
    function parseAttribute(context, nameSet) {
        // 获取属性名
        const match = /^[^\t\r\n\f />][^\t\r\n\f />=]*/.exec(context.source); // 不为null
        const name = match[0];
        nameSet.add(name);
        advanceBy(context, name.length);
        let value = undefined;
        if (/^[\t\r\n\f ]*=/.test(context.source)) {
            advanceSpaces(context);
            advanceBy(context, 1);
            advanceSpaces(context);
            value = parseAttributeValue(context);
        }
        // 针对v- 指令
        if (/^(v-[A-Za-z0-9-]|:|\.|@|#)/.test(name)) {
            // 获取指令名称
            const match = /(?:^v-([a-z0-9-]+))?(?:(?::|^\.|^@|^#)(\[[^\]]+\]|[^\.]+))?(.+)?$/i.exec(name);
            // 指令名。v-if 则获取 if
            let dirName = match[1];
            // TODO：指令参数  v-bind:arg
            // let arg: any
            // TODO：指令修饰符  v-on:click.modifiers
            // const modifiers = match[3] ? match[3].slice(1).split('.') : []
            return {
                type: NodeTypes.DIRECTIVE,
                name: dirName,
                exp: value && {
                    type: NodeTypes.SIMPLE_EXPRESSION,
                    content: value.content,
                    isStatic: false,
                    loc: value.loc
                },
                arg: undefined,
                modifiers: undefined,
                loc: {}
            };
        }
        return {
            type: NodeTypes.ATTRIBUTE,
            name,
            value: value && {
                type: NodeTypes.TEXT,
                content: value.content,
                loc: value.loc
            },
            loc: {}
        };
    }
    /**
     * 获取属性（attr）的 value
     */
    function parseAttributeValue(context) {
        let content = '';
        // 判断是单引号还是双引号
        const quote = context.source[0];
        const isQuoted = quote === `"` || quote === `'`;
        // 引号处理
        if (isQuoted) {
            advanceBy(context, 1);
            // 获取结束的 index
            const endIndex = context.source.indexOf(quote);
            // 获取指令的值。例如：v-if="isShow"，则值为 isShow
            if (endIndex === -1) {
                content = parseTextData(context, context.source.length);
            }
            else {
                content = parseTextData(context, endIndex);
                advanceBy(context, 1);
            }
        }
        return { content, isQuoted, loc: {} };
    }
    /**
     * 从<结束,
     *
     */
    function parseText(context) {
        const endTokens = ['<', '{{'];
        let endIndex = context.source.length;
        // 找到最后一个结束标志，如果是...<{{...，得到{{的索引
        for (let i = 0; i < endTokens.length; i++) {
            const index = context.source.indexOf(endTokens[i], 1);
            if (index !== -1 && endIndex > index) {
                endIndex = index;
            }
        }
        const content = parseTextData(context, endIndex);
        return {
            type: NodeTypes.TEXT,
            content
        };
    }
    function parseTextData(context, length) {
        const rawText = context.source.slice(0, length);
        // context.source 后移length单位长度
        advanceBy(context, length);
        return rawText;
    }
    /**
     * startwith
     * 也就是startswith
     */
    function startWith(source, searchString) {
        return source.startsWith(searchString);
    }
    /**
     *
     * ancestors是什么,是一个数组
     */
    // context: ParserContext
    function isEnd(context, ancestors) {
        const s = context.source;
        if (startWith(s, '</')) {
            for (let i = ancestors.length - 1; i >= 0; i--) {
                if (startWithEndTagOpen(s, ancestors[i].tag)) {
                    return true;
                }
            }
        }
        return !s;
    }
    /**
     *
     */
    function startWithEndTagOpen(source, tag) {
        return ((startWith(source, '</')) &&
            (source.slice(2, 2 + tag.length).toLowerCase() === tag.toLowerCase()) &&
            (/[\t\r\n\f />]/.test(source[2 + tag.length] || '>')));
    }
    function pushNode(nodes, node) {
        nodes.push(node);
    }
    /**
     * @处理interpolation数据
     */
    function parseInterpolation(context) {
        const [open, close] = ['{{', '}}'];
        advanceBy(context, 2); // open.length
        const closeIndex = context.source.indexOf(close);
        const preTrimContent = parseTextData(context, closeIndex);
        const content = preTrimContent.trim();
        advanceBy(context, 2);
        return {
            type: NodeTypes.INTERPOLATION,
            content: {
                type: NodeTypes.SIMPLE_EXPRESSION,
                isStatic: false,
                content
            }
        };
    }

    // export function sum(...args) {
    //     let sum = 0
    //     for (let i = 0; i < arguments.length; i++) {
    //         sum += arguments[i]
    //     }
    //     return sum
    // }
    const isText = (node) => node.type === NodeTypes.INTERPOLATION || node.type === NodeTypes.TEXT;
    const isOn = (key) => /^on[^a-z]/.test(key);
    const isString = (value) => typeof value === 'string';
    const isArray = (value) => Array.isArray(value);
    const isFunction = (value) => typeof value === 'function';
    const isObject = (value) => value !== null && typeof value === 'object';
    const hasChanged = (newVal, oldVal) => !Object.is(newVal, oldVal);
    const extend = Object.assign;
    const toDisplayString = (val) => String(val);
    /**
     * @空对象
     */
    const EMPTY_OBJ = {};

    function createDep(effects) {
        const dep = new Set(effects);
        return dep;
    }

    /**
     * @activeEffect
     */
    let activeEffect;
    /**
     * @用于存储响应式对象属性和它关联的依赖之间的关系
     */
    const targetMap = new WeakMap();
    /**
     * @effect主函数
     * @param fn
     */
    function effect(fn, options) {
        const _effect = new ReactiveEffect(fn);
        // options 存在就把option对象的属性加到effect对象里
        if (options) {
            extend(_effect, options);
        }
        if (!options || !options.lazy) {
            _effect.run();
        }
    }
    /**
     * @effect依赖类
     * fn: callback回调函数
     *
     */
    class ReactiveEffect {
        fn;
        scheduler;
        computed;
        constructor(fn, scheduler = null) {
            this.fn = fn;
            this.scheduler = scheduler;
        }
        run() {
            activeEffect = this;
            return this.fn();
        }
        // todo
        stop() {
        }
    }
    /**
     * @收集依赖
     * @param target
     * @param key
     * @returns
     */
    function track(target, key) {
        // console.log('track: 依赖收集')
        if (!activeEffect) {
            return;
        }
        let depsMap = targetMap.get(target);
        if (!depsMap) {
            targetMap.set(target, (depsMap = new Map()));
        }
        // 一个key(读取reactive对象的属性名)对应一个effect，存在问题
        let dep = depsMap.get(key);
        if (!dep) {
            depsMap.set(key, (dep = createDep()));
        }
        trackEffects(dep);
    }
    /**
     * @收集一个key的所有依赖
     * @param dep
     * @returns
     */
    const trackEffects = (dep) => {
        return dep.add(activeEffect); // ！非空断言操作符
    };
    /**
     * @trigglce触发依赖
     * @param target
     * @param key
     * @param value
     * @returns
     */
    function triggle(target, key, value) {
        // console.log('triggle: 依赖触发')
        const depsMap = targetMap.get(target);
        if (!depsMap) {
            return;
        }
        const dep = depsMap.get(key);
        if (!dep) {
            return;
        }
        triggleEffects(dep);
    }
    /**
     * @触发一个响应式对象属性key的所有依赖
     * @param dep
     */
    const triggleEffects = (dep) => {
        let effects = isArray(dep) ? dep : [...dep];
        //先触发computed属性的依赖，再触发无computed属性的依赖
        for (const effect of effects) {
            if (effect.computed) {
                triggleEffect(effect);
            }
        }
        for (const effect of effects) {
            if (!effect.computed) {
                triggleEffect(effect);
            }
        }
    };
    /**
     * 依赖effect的执行
     * @param effect
     */
    function triggleEffect(effect) {
        // scheduler属性
        if (effect.scheduler) {
            effect.scheduler();
        }
        else {
            effect.run();
        }
    }

    const get = createGetter();
    const set = createSetter();
    const mutableHandlers = {
        get,
        set
    };
    function createGetter() {
        return function get(target, key, receiver) {
            // 收集触发getter的函数
            const res = Reflect.get(target, key, receiver);
            track(target, key);
            return res;
        };
    }
    function createSetter() {
        return function set(target, key, value, receiver) {
            const res = Reflect.set(target, key, value, receiver);
            triggle(target, key);
            return res;
        };
    }

    const reactiveMap = new WeakMap();
    var ReactiveFlags;
    (function (ReactiveFlags) {
        ReactiveFlags["IS_RACTIVE"] = "__v_isReactive";
    })(ReactiveFlags || (ReactiveFlags = {}));
    /**
     * @reactive响应式入口函数
     * @param 只能是object类型
     */
    function reactive(target) {
        return createReactiveObject(target, mutableHandlers, reactiveMap);
    }
    function createReactiveObject(target, baseHandlers, proxyMap) {
        const existProxy = proxyMap.get(target);
        if (existProxy) {
            return existProxy;
        }
        const proxy = new Proxy(target, baseHandlers);
        proxy[ReactiveFlags.IS_RACTIVE] = true;
        proxyMap.set(target, proxy);
        return proxy;
    }
    /**
     * @author liheng
     * @用于判断是否是Reactive类型
     */
    function isReactive(value) {
        return !!(value && value[ReactiveFlags.IS_RACTIVE]);
    }

    function ref(value) {
        return createRef(value, false);
    }
    function createRef(rawValue, shallow) {
        if (isRef(rawValue)) {
            return rawValue;
        }
        return new RefImpl(rawValue, shallow);
    }
    class RefImpl {
        __v_isShallow;
        _value;
        _rawValue; // 原始值
        dep = undefined; // 依赖收集
        __v_isRef = true;
        constructor(value, __v_isShallow) {
            this.__v_isShallow = __v_isShallow;
            this._rawValue = value;
            this._value = __v_isShallow ? value : toReactive(value);
        }
        get value() {
            // console.log('get value')
            trackRefValue(this);
            return this._value;
        }
        set value(newVal) {
            // console.log('set value')
            if (hasChanged(this._rawValue, newVal)) {
                this._rawValue = newVal;
                this._value = toReactive(newVal);
                trigglerRefValue(this);
            }
        }
    }
    function trackRefValue(ref) {
        if (activeEffect) {
            trackEffects(ref.dep || (ref.dep = createDep()));
        }
    }
    function trigglerRefValue(ref) {
        if (ref.dep) {
            triggleEffects(ref.dep);
        }
    }
    /**
     *
     * @是否是Ref类型
     * @returns boolean
     *
     */
    function isRef(r) {
        return !!(r && r.__v_isRef === true);
    }
    /**
     *
     * @入参值如果是对象就变成reactive类型
     * @returns
     */
    const toReactive = (value) => {
        return isObject(value) ? reactive(value) : value;
    };

    class ComputedRefImpl {
        dep = undefined;
        _value;
        effect;
        __v_isRef = true;
        _dirty = true;
        constructor(getter) {
            this.effect = new ReactiveEffect(getter, () => {
                if (!this._dirty) {
                    this._dirty = true;
                    trigglerRefValue(this); // 依赖触发写在这...
                }
            });
            this.effect.computed = this; // 给一个computed属性，要在ReactiveEffect里注明?
        }
        get value() {
            trackRefValue(this);
            if (this._dirty) {
                this._dirty = false;
                this._value = this.effect.run();
            }
            return this._value;
        }
    }
    function computed(getterOrOptions) {
        let getter;
        const onlyGetter = isFunction(getterOrOptions);
        if (onlyGetter) {
            getter = getterOrOptions;
        }
        const cRef = new ComputedRefImpl(getter);
        return cRef;
    }

    let isFlushPending = false;
    const pendingPreFlushCbs = [];
    const resolvedPromise = Promise.resolve();
    /**
     * @调度系统规则
     */
    function quenePreFlushCb(cb) {
        queneCb(cb, pendingPreFlushCbs);
    }
    /**
     *
     * @param cb
     * @param pendingQuene
     */
    function queneCb(cb, pendingQuene) {
        pendingQuene.push(cb);
        queneFlush();
    }
    /**
     * @依次执行队列中的callback函数
     */
    function queneFlush() {
        if (!isFlushPending) {
            isFlushPending = true;
            // 把任务放到微任务里，以改变执行规则
            resolvedPromise.then(flushJobs);
        }
    }
    /**
     *
     */
    function flushJobs() {
        isFlushPending = false;
        flushPreFlushCbs();
    }
    /**
     * @任务队列依次触发job
     * @param cb
     */
    function flushPreFlushCbs() {
        if (pendingPreFlushCbs.length) {
            let activePreFlushCbs = [...new Set(pendingPreFlushCbs)];
            // let activePreFlushCbs = pendingPreFlushCbs.slice()
            // Set在对函数进行去重比较时，可能会改变数组的内部状态，导致某些元素变成 undefined
            pendingPreFlushCbs.length = 0;
            for (let i = 0; i < activePreFlushCbs.length; i++) {
                // 类型收窄
                const cb = activePreFlushCbs[i];
                if (typeof cb === 'function') {
                    cb();
                }
            }
        }
    }

    /**
     * @watch入口函数
     * @param source
     * @param cb
     * @param options
     */
    function watch(source, cb, options) {
        doWatch(source, cb, options);
    }
    /**
     * @Watch的实现
     * @param source
     * @param cb
     * @param param2
     */
    function doWatch(source, cb, { immediate, deep } = EMPTY_OBJ) {
        let getter;
        // ref还没实现
        if (isReactive(source)) {
            getter = () => source;
            deep = true; // 是Reactive对象..deep变成true
        }
        else {
            getter = () => { };
        }
        if (cb && deep) {
            // getter浅拷贝....  
            const baseGetter = getter;
            getter = () => baseGetter();
        }
        let oldValue = {};
        // job
        const job = () => {
            if (cb) {
                const newValue = effect.run();
                // deep 为什么要加入或
                if (deep || hasChanged(newValue, oldValue)) {
                    // 触发回调
                    cb(newValue, oldValue);
                    oldValue = newValue;
                }
            }
        };
        let scheduler = () => quenePreFlushCb(job);
        const effect = new ReactiveEffect(getter, scheduler);
        if (cb) {
            if (immediate) {
                job();
            }
            else {
                oldValue = effect.run();
            }
        }
        else {
            // 没有回调...
            effect.run();
        }
        return () => {
            effect.stop();
        };
    }

    /**
     * @对props里面的clas和style进行增强处理
     */
    function normalizeClass(value) {
        let res = '';
        if (isString(value)) {
            res = value;
        }
        else if (isArray(value)) {
            for (let i = 0; i < value.length; i++) {
                const normaized = normalizeClass(value[i]);
                if (normaized) {
                    res += normaized + ' ';
                }
            }
        }
        else if (isObject(value)) {
            for (const class_name in value) {
                if (value[class_name]) {
                    res += class_name + ' ';
                }
            }
        }
        return res.trim();
    }

    var ShapeFlags;
    (function (ShapeFlags) {
        ShapeFlags[ShapeFlags["ELEMENT"] = 1] = "ELEMENT";
        // 组件
        ShapeFlags[ShapeFlags["FUNCTIONAL_COMPONENT"] = 2] = "FUNCTIONAL_COMPONENT";
        // 
        ShapeFlags[ShapeFlags["STATEFUL_COMPONENT"] = 4] = "STATEFUL_COMPONENT";
        ShapeFlags[ShapeFlags["TEXT_CHILDREN"] = 8] = "TEXT_CHILDREN";
        ShapeFlags[ShapeFlags["ARRAY_CHILDREN"] = 16] = "ARRAY_CHILDREN";
        // 插槽
        ShapeFlags[ShapeFlags["SLOTS_CHILDREN"] = 32] = "SLOTS_CHILDREN";
        ShapeFlags[ShapeFlags["TELEPORT"] = 64] = "TELEPORT";
        ShapeFlags[ShapeFlags["SUSPENSE"] = 128] = "SUSPENSE";
        ShapeFlags[ShapeFlags["COMPONENT_SHOULD_KEEP_ALIVE"] = 256] = "COMPONENT_SHOULD_KEEP_ALIVE";
        ShapeFlags[ShapeFlags["COMPONENT_KEPT_ALIVE"] = 512] = "COMPONENT_KEPT_ALIVE";
        ShapeFlags[ShapeFlags["COMPONENT"] = 6] = "COMPONENT";
    })(ShapeFlags || (ShapeFlags = {}));

    /**
     * 创建注释节点
     */
    function createCommentVNode(text) {
        return createVNode(Comment$1, null, text);
    }
    // 组件: 进入isObeject 进入shapefalgs.stateful_comonent
    const Fragment = Symbol('Fragment'); // 段
    const Text$1 = Symbol('Text');
    const Comment$1 = Symbol('Comment');
    /**
     * @h函数构建vnode的主要逻辑
     */
    function createVNode(type, props, children) {
        if (props) {
            let { class: klass, style } = props;
            if (klass && !isString(klass)) {
                props.class = normalizeClass(klass);
            }
            // style.
            // if()
        }
        const shapeFlag = isString(type) ? ShapeFlags.ELEMENT : isObject(type) ? ShapeFlags.STATEFUL_COMPONENT : 0;
        return createBaseVNode(type, props, children, shapeFlag);
    }
    function createBaseVNode(type, props, children, shapeFlag) {
        const vnode = {
            __v_isVNode: true,
            type,
            props,
            shapeFlag
        };
        // 对props的class和style进行增强处理
        normalizeChildren(vnode, children);
        return vnode;
    }
    /**
     * @处理h函数参数里的children属性
     * 改变shapeFlag
     * 传入的可能是'hello' , [vnode1,vnode2] ，1
     * 我在测试案例里写的是文本类型
     */
    function normalizeChildren(vnode, children) {
        let type = 0;
        //const { shapeFlag } = vnode // 解构
        if (children == null) {
            children = null;
        }
        else if (isArray(children)) {
            type = ShapeFlags.ARRAY_CHILDREN;
        }
        else if (isFunction(children)) ;
        else {
            children = String(children);
            type = ShapeFlags.TEXT_CHILDREN;
        }
        vnode.children = children;
        vnode.shapeFlag |= type;
    }
    function isVNode(value) {
        return value ? value.__v_isVNode === true : false;
    }
    function isSameVNodeType(n1, n2) {
        return n1.type === n2.type && n1.key === n2.key;
    }

    /**
     * @h函数
     * 使用h函数可以生成vnode
     */
    function h(type, propsOrChildren, children) {
        const l = arguments.length;
        if (l === 2) {
            // 是对象不是数组 可能是props或者array children
            if (isObject(propsOrChildren) && !isArray(propsOrChildren)) {
                // 是VNOde那第二个参数就是children
                if (isVNode(propsOrChildren)) {
                    return createVNode(type, null, [propsOrChildren]);
                }
                // 是对象不是VNode,那就是props
                return createVNode(type, propsOrChildren, null);
            }
            else {
                return createVNode(type, null, propsOrChildren);
            }
        }
        else {
            if (l > 3) {
                children = Array.prototype.slice.call(arguments, 2);
            }
            else if (l === 3 && isVNode(children)) {
                children = [children];
            }
            return createVNode(type, propsOrChildren, children);
        }
    }

    /**
     * @组件工具
     *
     */
    function normalizeVNode(child) {
        if (isObject(child)) {
            return cloneIfMounted(child);
        }
        else {
            return createVNode(Text, null, child);
        }
    }
    function cloneIfMounted(obj) {
        return obj;
    }
    /**
     *
     * instance 的vnode属性和render属性
     */
    function renderComponentRoot(instance) {
        // with
        const { vnode, render, data = {} } = instance;
        let result;
        try {
            if (vnode.shapeFlag & ShapeFlags.STATEFUL_COMPONENT) {
                // render!()是什么写法
                result = normalizeVNode(render.call(data, data));
            }
        }
        catch (err) {
            console.log(err);
        }
        return result;
    }

    //TODO：在生命周期中访问响应式数据
    /**
     * @生命周期钩子
     */
    var LifeclcleHooks;
    (function (LifeclcleHooks) {
        LifeclcleHooks["BEFORE_CREATE"] = "bc";
        LifeclcleHooks["CREATE"] = "c";
        LifeclcleHooks["BEFORE_MOUNT"] = "bm";
        LifeclcleHooks["MOUNTED"] = "m";
    })(LifeclcleHooks || (LifeclcleHooks = {}));
    /**
     * @注册hooks
     */
    function injectHook(type, hook, target) {
        //Note：target是什么
        if (target) {
            target[type] = hook;
            return hook;
        }
    }
    /**
     * @创建一个指定的hook的方法
     *
     */
    const createHook = (lifecycle) => {
        return (hook, target) => injectHook(lifecycle, hook, target);
    };
    /**
     * 创建bm钩子
     */
    const onBeforeMount = createHook(LifeclcleHooks.BEFORE_MOUNT);
    /**
     * 创建m钩子
     */
    const onMounted = createHook(LifeclcleHooks.MOUNTED);

    let uid = 0;
    /**
     * 根据虚拟DOM创建组件实例
     */
    function createComponentInstance(vnode) {
        const type = vnode.type;
        const instance = {
            // FIXME：isMounted在哪。
            uid: uid++,
            vnode,
            type, // 组件类型
            subTree: null, // render函数返回值
            effect: null, //reactiveEffect实例
            update: null,
            render: null, //组件内的render函数
            isMounted: false,
            bc: null,
            c: null,
            bm: null,
            m: null,
        };
        return instance;
    }
    /**
     * 规范化组件实例数据
     * 这有什么用?把type里的render函数赋给了instance的render属性
     */
    function setupComponent(instance) {
        const setupResult = setupStatefulComponent(instance);
        return setupResult;
    }
    function setupStatefulComponent(instance) {
        //NOTE: instance.type.setup属性是在哪定义的
        // 在type找到setup属性
        const component = instance.type;
        const { setup } = component;
        if (setup) {
            const setupResult = setup();
            handleSetResult(instance, setupResult);
        }
        else {
            finishComponentSetup(instance);
        }
    }
    function finishComponentSetup(instance) {
        const Component = instance.type;
        // 组件不存在时才重新赋值
        if (!instance.render) {
            // 存在编辑器，并且组件中不包含 render 函数，同时包含 template 模板，则直接使用编辑器进行编辑，得到 render 函数
            if (compile$1 && !Component.render) {
                if (Component.template) {
                    // 这里就是 runtime 模块和 compile 模块结合点
                    const template = Component.template;
                    Component.render = compile$1(template);
                }
            }
            instance.render = Component.render;
        }
        // NOTE: 改变options中的this指向
        applyOptions(instance);
    }
    function applyOptions(instance) {
        // instance type的data属性 和 dataOptions使用同一内存
        const { data: dataOptions, beforeCreate, created, beforeMount, mounted } = instance.type;
        if (beforeCreate) {
            callHook(beforeCreate, instance.data);
        }
        if (dataOptions) {
            const data = dataOptions();
            if (isObject(data)) {
                // 数据是对象就进入reactive
                instance.data = reactive(data);
            }
        }
        if (created) {
            callHook(created, instance.data);
        }
        // NOTE: 这种写法
        function registerLifecycleHook(register, hook) {
            register(hook?.bind(instance.data), instance);
        }
        registerLifecycleHook(onBeforeMount, beforeMount); //执行register（hook，instance）
        registerLifecycleHook(onMounted, mounted);
    }
    function callHook(hook, proxy) {
        hook.bind(proxy)();
    }
    function handleSetResult(instance, setupResult) {
        if (isFunction(setupResult)) {
            instance.render = setupResult;
        }
        finishComponentSetup(instance);
    }
    /**
     * 编辑器实例
     */
    let compile$1;
    /**
     * 用来注册编译器的运行时
     */
    function registerRuntimeCompiler(_compile) {
        compile$1 = _compile;
    }

    /**
     * 创建 app 实例，这是一个闭包函数
     */
    function createAppAPI(render) {
        return function createApp(rootComponent, rootProps = null) {
            const app = {
                _component: rootComponent,
                _container: null,
                // 挂载方法
                mount(rootContainer) {
                    // 直接通过 createVNode 方法构建 vnode
                    const vnode = createVNode(rootComponent, rootProps);
                    // 通过 render 函数进行挂载
                    render(vnode, rootContainer);
                }
            };
            return app;
        };
    }

    /**
     * @render 渲染函数
     */
    /**
     * Render主逻辑
     */
    function createRenderer(option) {
        return baseCreateRenderer(option);
    }
    // TODO:需要阅读baseCreateRender
    function baseCreateRenderer(option) {
        const { patchProp: hostPatchProp, insert: hostInsert, createElement: hostCreateElement, setElementText: hostSetElementText, remove: hostRemove, createText: hostCreateText, setText: hostSetText, createComment: hostCreateComment } = option;
        /**
         * @元素更新入口
         * 包括挂载和更新两种操作，
         * 还有卸载
         */
        const processElement = (oldVNode, newVNode, container, anchor) => {
            // 挂载
            if (oldVNode === null) {
                mountElement(newVNode, container, anchor);
            }
            else { //更新
                patchElement(oldVNode, newVNode);
            }
        };
        /**
         * type是Text时进入
         *
         */
        function processText(oldVNode, newVNode, container, anchor) {
            if (oldVNode === null) {
                newVNode.el = hostCreateText(newVNode.children);
                hostInsert(newVNode.el, container, anchor);
            }
            else {
                const el = (newVNode.el = oldVNode.el);
                if (newVNode.children !== oldVNode.children) {
                    hostSetText(el, newVNode.children);
                }
            }
        }
        function processCommentNode(oldVNode, newVNode, container, anchor) {
            if (oldVNode === null) {
                newVNode.el = hostCreateComment((newVNode.children || ''));
                hostInsert(newVNode.el, container, anchor);
            }
            else {
                // 不更新
                newVNode.el = oldVNode.el;
            }
        }
        function processFragment(oldVNode, newVNode, container, anchor) {
            if (oldVNode === null) {
                mountChildren(newVNode.children, container, anchor);
            }
            else {
                patchChildren(oldVNode, newVNode, container, anchor);
            }
        }
        function processComponent(oldVNode, newVNode, container, anchor) {
            if (oldVNode === null) {
                mountComponent(newVNode, container, anchor);
            }
        }
        /**
         *
         * @diff
         *
         */
        const patchKeyedChildren = (oldChildren, newChildren, container, parentAnchor) => {
            let i = 0;
            let newChildrenLength = newChildren.length;
            let oldChildrenEnd = oldChildren.length - 1;
            let newChildrenEnd = newChildren.length - 1;
            /**
             * 移动节点到指定位置
             */
            const move = (vnode, container, anchor) => {
                const { el } = vnode;
                hostInsert(el, container, anchor);
            };
            // 1. 从前向后同步
            while (i <= oldChildrenEnd && i <= newChildrenEnd) {
                const oldVNode = oldChildren[i];
                const newVNode = normalizeVNode(newChildren[i]);
                if (isSameVNodeType(oldVNode, newVNode)) {
                    patch(oldVNode, newVNode, container, null);
                }
                else {
                    break;
                }
                i++;
            }
            // 2. 从后向前同步
            while (i <= oldChildrenEnd && i <= newChildrenEnd) {
                const oldVNode = oldChildren[oldChildrenEnd];
                const newVNode = normalizeVNode(newChildren[newChildrenEnd]);
                if (isSameVNodeType(oldVNode, newVNode)) {
                    patch(oldVNode, newVNode, container, null);
                }
                else {
                    break;
                }
                oldChildrenEnd--;
                newChildrenEnd--;
            }
            // 3. 新增节点（新列表更长）
            if (i > oldChildrenEnd) {
                if (i <= newChildrenEnd) {
                    const nextPos = newChildrenEnd + 1;
                    const anchor = nextPos < newChildren.length ? newChildren[nextPos].el : parentAnchor;
                    while (i <= newChildrenEnd) {
                        patch(null, normalizeVNode(newChildren[i]), container, anchor);
                        i++;
                    }
                }
            }
            // 4. 删除节点（旧列表更长）
            else if (i > newChildrenEnd) {
                while (i <= oldChildrenEnd) {
                    unmount(oldChildren[i]);
                    i++;
                }
            }
            // 5. 乱序的 diff 比对
            else {
                const oldStartIndex = i;
                const newStartIndex = i;
                const keyToNewIndexMap = new Map();
                for (i = newStartIndex; i <= newChildrenEnd; i++) {
                    const nextChild = normalizeVNode(newChildren[i]);
                    if (nextChild.key != null) {
                        keyToNewIndexMap.set(nextChild.key, i);
                    }
                }
                let j;
                let patched = 0;
                const toBePatched = newChildrenEnd - newStartIndex + 1;
                let moved = false;
                let maxNewIndexSoFar = 0;
                const newIndexToOldIndexMap = new Array(toBePatched);
                for (i = 0; i < toBePatched; i++)
                    newIndexToOldIndexMap[i] = 0;
                for (i = oldStartIndex; i <= oldChildrenEnd; i++) {
                    const prevChild = oldChildren[i];
                    if (patched >= toBePatched) {
                        unmount(prevChild);
                        continue;
                    }
                    let newIndex;
                    if (prevChild.key != null) {
                        newIndex = keyToNewIndexMap.get(prevChild.key);
                    }
                    if (newIndex === undefined) {
                        unmount(prevChild);
                    }
                    else {
                        newIndexToOldIndexMap[newIndex - newStartIndex] = i + 1;
                        if (newIndex >= maxNewIndexSoFar) {
                            maxNewIndexSoFar = newIndex;
                        }
                        else {
                            moved = true;
                        }
                        patch(prevChild, newChildren[newIndex], container, null);
                        patched++;
                    }
                }
                const increasingNewIndexSequence = moved
                    ? getSequence(newIndexToOldIndexMap)
                    : [];
                j = increasingNewIndexSequence.length - 1;
                for (i = toBePatched - 1; i >= 0; i--) {
                    const nextIndex = newStartIndex + i;
                    const nextChild = newChildren[nextIndex];
                    const anchor = nextIndex + 1 < newChildrenLength
                        ? newChildren[nextIndex + 1].el
                        : parentAnchor;
                    if (newIndexToOldIndexMap[i] === 0) {
                        patch(null, nextChild, container, anchor);
                    }
                    else if (moved) {
                        if (j < 0 || i !== increasingNewIndexSequence[j]) {
                            move(nextChild, container, anchor);
                        }
                        else {
                            j--;
                        }
                    }
                }
            }
        };
        const mountComponent = (newVNode, container, anchor) => {
            newVNode.component = createComponentInstance(newVNode);
            const instance = newVNode.component;
            //
            setupComponent(instance);
            // 
            setupRenderEffect(instance, newVNode, container, anchor);
        };
        /**
         * @
         * 这里面的children是一个数组或者字符串？
         */
        const mountChildren = (children, container, anchor) => {
            if (isString(children)) {
                children = children.split('');
            }
            for (let i = 0; i < children.length; i++) {
                // normalizeVNode 的结果写回 children 数组
                const child = (children[i] = normalizeVNode(children[i]));
                // const child = (children = normalizeVNode(children[i]))
                patch(null, child, container, anchor);
            }
        };
        const mountElement = (vnode, container, anchor) => {
            const { type, props, shapeFlag } = vnode;
            const el = (vnode.el = hostCreateElement(type));
            if (shapeFlag & ShapeFlags.TEXT_CHILDREN) {
                hostSetElementText(el, vnode.children);
            }
            else if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {
                mountChildren(vnode.children, el, anchor);
            }
            if (props) {
                //for of 需要iterable ，如果是对象会报错
                for (const key in props) {
                    hostPatchProp(el, key, null, props[key]);
                }
            }
            hostInsert(el, container, anchor);
        };
        // 
        const patch = (oldVNode, newVNode, container, anchor = null) => {
            if (oldVNode && !isSameVNodeType(oldVNode, newVNode)) {
                unmount(oldVNode);
                oldVNode = null;
            }
            if (oldVNode === newVNode) {
                return;
            }
            const { type, shapeFlag } = newVNode;
            switch (type) {
                case Text:
                    processText(oldVNode, newVNode, container, anchor);
                    break;
                case Comment:
                    processCommentNode(oldVNode, newVNode, container, anchor);
                    break;
                case Fragment:
                    processFragment(oldVNode, newVNode, container, anchor);
                    break;
                default:
                    if (shapeFlag & ShapeFlags.ELEMENT) {
                        // 元素
                        processElement(oldVNode, newVNode, container, anchor);
                    }
                    else if (shapeFlag & ShapeFlags.COMPONENT) {
                        // 组件
                        processComponent(oldVNode, newVNode, container, anchor);
                    }
            }
        };
        /**
         * @卸载虚拟DOM
         */
        const unmount = (VNode) => {
            // 传入.el  DOM
            hostRemove(VNode.el);
        };
        /**
         * @元素更新
         */
        const patchElement = (oldVNode, newVNode) => {
            const el = (newVNode.el = oldVNode.el);
            const oldProps = oldVNode.props || EMPTY_OBJ;
            const newProps = newVNode.props || EMPTY_OBJ;
            patchChildren(oldVNode, newVNode, el, null);
            // 不是patchProp
            patchProps(el, newVNode, oldProps, newProps);
        };
        /**
         * @更新vnode的children属性
         */
        const patchChildren = (oldVNode, newVNode, container, anchor) => {
            const c1 = oldVNode && oldVNode.children;
            const prevShapeFlag = oldVNode ? oldVNode.shapeFlag : 0;
            const c2 = newVNode.children;
            const { shapeFlag } = newVNode;
            // 新vn的children是文本
            if (shapeFlag & ShapeFlags.TEXT_CHILDREN) {
                // 旧vn的children是数组
                if (prevShapeFlag & ShapeFlags.ARRAY_CHILDREN) {
                    // 待定
                    patchKeyedChildren(c1, c2, container, anchor);
                }
                if (c1 !== c2) {
                    hostSetElementText(container, c2);
                }
                // 这里为什么要这样写if
            }
            else {
                if (prevShapeFlag & ShapeFlags.ARRAY_CHILDREN) {
                    // diff计算
                    patchKeyedChildren(c1, c2, container, anchor);
                }
                else {
                    if (prevShapeFlag & ShapeFlags.TEXT_CHILDREN) {
                        hostSetElementText(container, '');
                    }
                    if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) ;
                }
            }
        };
        /**
         * @和patchProp有什么区别
         *
         */
        const patchProps = (el, vnode, oldProp, newProp) => {
            if (oldProp !== newProp) {
                for (const key in newProp) {
                    const next = newProp[key];
                    const prev = oldProp[key];
                    if (next !== prev) {
                        hostPatchProp(el, key, prev, next);
                    }
                }
            }
            if (oldProp !== EMPTY_OBJ) {
                for (const key in oldProp) {
                    if (!(key in newProp)) {
                        hostPatchProp(el, key, oldProp[key], null);
                    }
                }
            }
        };
        /**
         * @组件渲染方法
         */
        const setupRenderEffect = (instance, initialVNode, container, anchor) => {
            /**
             * 组件更新方法
             */
            const componentUpdateFn = () => {
                if (!instance.isMounted) {
                    const { bm, m } = instance;
                    if (bm) {
                        bm();
                    }
                    const subTree = (instance.subTree = renderComponentRoot(instance));
                    patch(null, subTree, container, anchor);
                    if (m) {
                        m();
                    }
                    initialVNode.el = subTree.el;
                    instance.isMounted = true;
                }
                else {
                    // 如果说组件已经挂载
                    let { next, vnode } = instance;
                    if (!next) {
                        next = vnode;
                    }
                    const nextTree = renderComponentRoot(instance);
                    // 保存以前的subTree，并在下一步更新subTree属性
                    const prevTree = instance.subTree;
                    instance.subTree = nextTree;
                    patch(prevTree, nextTree, container, anchor);
                    // 更新next属性的el属性
                    next.el = nextTree.el;
                }
            };
            // NOTE：组件实例的effect属性 通过 fn和调度器创建effect依赖
            const effect = (instance.effect = new ReactiveEffect(componentUpdateFn, () => quenePreFlushCb(update)));
            // NOTE: update函数就是 执行effect中回调函数
            const update = (instance.update = () => effect.run());
            update();
        };
        /**
         * @render入口
         */
        const render = (vnode, container) => {
            if (vnode === null) {
                if (container._vnode) {
                    //
                    unmount(container._vnode);
                }
            }
            else {
                // 进入patch函数
                patch(container._vnode || null, vnode, container);
            }
            // 完成后 在container打上_vnode属性
            container._vnode = vnode;
        };
        // 这样返回...
        return {
            render,
            //   hydrate,
            createApp: createAppAPI(render)
        };
    }
    /**
     * 获取最长递增子序列下标
     * 维基百科：https://en.wikipedia.org/wiki/Longest_increasing_subsequence
     * 百度百科：https://baike.baidu.com/item/%E6%9C%80%E9%95%BF%E9%80%92%E5%A2%9E%E5%AD%90%E5%BA%8F%E5%88%97/22828111
     */
    function getSequence(arr) {
        // 获取一个数组浅拷贝。注意 p 的元素改变并不会影响 arr
        // p 是一个最终的回溯数组，它会在最终的 result 回溯中被使用
        // 它会在每次 result 发生变化时，记录 result 更新前最后一个索引的值
        const p = arr.slice();
        // 定义返回值（最长递增子序列下标），因为下标从 0 开始，所以它的初始值为 0
        const result = [0];
        let i, j, u, v, c;
        // 当前数组的长度
        const len = arr.length;
        // 对数组中所有的元素进行 for 循环处理，i = 下标
        for (i = 0; i < len; i++) {
            // 根据下标获取当前对应元素
            const arrI = arr[i];
            // 
            if (arrI !== 0) {
                // 获取 result 中的最后一个元素，即：当前 result 中保存的最大值的下标
                j = result[result.length - 1];
                // arr[j] = 当前 result 中所保存的最大值
                // arrI = 当前值
                // 如果 arr[j] < arrI 。那么就证明，当前存在更大的序列，那么该下标就需要被放入到 result 的最后位置
                if (arr[j] < arrI) {
                    p[i] = j;
                    // 把当前的下标 i 放入到 result 的最后位置
                    result.push(i);
                    continue;
                }
                // 不满足 arr[j] < arrI 的条件，就证明目前 result 中的最后位置保存着更大的数值的下标。
                // 但是这个下标并不一定是一个递增的序列，比如： [1, 3] 和 [1, 2] 
                // 所以我们还需要确定当前的序列是递增的。
                // 计算方式就是通过：二分查找来进行的
                // 初始下标
                u = 0;
                // 最终下标
                v = result.length - 1;
                // 只有初始下标 < 最终下标时才需要计算
                while (u < v) {
                    // (u + v) 转化为 32 位 2 进制，右移 1 位 === 取中间位置（向下取整）例如：8 >> 1 = 4;  9 >> 1 = 4; 5 >> 1 = 2
                    // https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Operators/Right_shift
                    // c 表示中间位。即：初始下标 + 最终下标 / 2 （向下取整）
                    c = (u + v) >> 1;
                    // 从 result 中根据 c（中间位），取出中间位的下标。
                    // 然后利用中间位的下标，从 arr 中取出对应的值。
                    // 即：arr[result[c]] = result 中间位的值
                    // 如果：result 中间位的值 < arrI，则 u（初始下标）= 中间位 + 1。即：从中间向右移动一位，作为初始下标。 （下次直接从中间开始，往后计算即可）
                    if (arr[result[c]] < arrI) {
                        u = c + 1;
                    }
                    else {
                        // 否则，则 v（最终下标） = 中间位。即：下次直接从 0 开始，计算到中间位置 即可。
                        v = c;
                    }
                }
                // 最终，经过 while 的二分运算可以计算出：目标下标位 u
                // 利用 u 从 result 中获取下标，然后拿到 arr 中对应的值：arr[result[u]]
                // 如果：arr[result[u]] > arrI 的，则证明当前  result 中存在的下标 《不是》 递增序列，则需要进行替换
                if (arrI < arr[result[u]]) {
                    if (u > 0) {
                        p[i] = result[u - 1];
                    }
                    // 进行替换，替换为递增序列
                    result[u] = i;
                }
            }
        }
        // 重新定义 u。此时：u = result 的长度
        u = result.length;
        // 重新定义 v。此时 v = result 的最后一个元素
        v = result[u - 1];
        // 自后向前处理 result，利用 p 中所保存的索引值，进行最后的一次回溯
        while (u-- > 0) {
            result[u] = v;
            v = p[v];
        }
        return result;
    }

    /**
     * @元素操作
     */
    const nodeOps = {
        insert: (child, parent, anchor) => {
            parent.insertBefore(child, anchor || null);
        },
        createElement: (tag) => {
            return document.createElement(tag);
        },
        setElementText: (el, text) => {
            el.textContent = text;
        },
        // child是一个VNode
        remove: (child) => {
            const parent = child.parentNode;
            if (parent) {
                parent.removeChild(child);
            }
        },
        createText: (text) => {
            return document.createTextNode(text);
        },
        // node 是一个element
        setText: (node, text) => {
            node.nodeValue = text;
        },
        createComment: (text) => {
            return document.createComment(text);
        }
    };

    /**
     * @为class打补丁
     */
    function patchClass(el, value) {
        if (value === null) {
            el.removeAttribute('class');
            // isSVG
        }
        else {
            // 比setAttribute更高效
            el.className = value;
        }
    }

    /**
     * 通过 DOM properity指定属性
     */
    function patchDOMProp(el, key, value) {
        try {
            el[key] = value;
        }
        catch (el) {
        }
    }

    /**
     * @通过setAttribute设置属性
     */
    function attrs(el, key, value) {
        if (value == null) {
            el.removeAttribute(key);
        }
        else {
            el.setAttribute(key, value);
        }
    }

    /**
     * @对style属性的特殊处理
     */
    function patchStyle(el, prev, next) {
        const style = el.style;
        const isCssString = isString(next);
        if (next && !isCssString) {
            for (const key in next) {
                setStyle(style, key, next[key]);
            }
            if (prev && !isString(prev)) {
                for (const key in prev) {
                    if (next[key] == null) {
                        setStyle(style, key, '');
                    }
                }
            }
        }
    }
    function setStyle(style, name, val) {
        style[name] = val;
    }

    /**
     * @patchEvent更新DOM中的事件
     */
    function patchEvent(el, rawName, prevValue, nextValue) {
        const invokers = el._vei || (el._vei = {});
        const existingInvoker = invokers[rawName];
        // 存在缓存事件和新事件 确定是更新
        if (nextValue && existingInvoker) {
            existingInvoker.value = nextValue;
        }
        else {
            const name = parseName(rawName);
            if (nextValue) {
                const invoker = (invokers[rawName] = createInvoker(nextValue));
                el.addEventListener(name, invoker);
            }
            else if (existingInvoker) {
                // 不存在新值 存在缓存值
                el.removeEventListener(name, existingInvoker);
                invokers[rawName] = undefined;
            }
        }
    }
    function parseName(name) {
        return name.slice(2).toLowerCase();
    }
    /**
     * 创建invoker，使用value属性存储事件
     */
    function createInvoker(initialValue) {
        const invoker = (e) => {
            invoker.value && invoker.value();
        };
        invoker.value = initialValue;
        return invoker;
    }

    /**
     * @属性更新
     * class，style，value，type等属性更新需要不同的方法
     *
     */
    const patchProp = (el, key, prevValue, nextValue) => {
        if (key === 'class') {
            patchClass(el, nextValue);
        }
        else if (key === 'style') {
            patchStyle(el, prevValue, nextValue);
        }
        else if (isOn(key)) {
            patchEvent(el, key, prevValue, nextValue);
            // to do 事件
        }
        else if (shouldSetAsProp(el, key)) {
            //
            patchDOMProp(el, key, nextValue);
        }
        else {
            // id,
            attrs(el, key, nextValue);
        }
    };
    /**
    * @判断是否用DOMproperity还是setAttribute
     */
    function shouldSetAsProp(el, key) {
        if (key === 'form') {
            return false;
        }
        if (key === 'list' && el.tagName === 'INPUT') {
            return false;
        }
        if (key === 'type' && el.tagName === 'TEXTAREA') {
            return false;
        }
        return key in el;
    }

    const RendererOptions = extend({ patchProp }, nodeOps);
    let renderer;
    /**
     * @首次调用并缓存，后续使用避免再次创建
     * 使用nodeops和patch可以实现平台迁移，如小程序，webGL等
     */
    function ensureRenderer() {
        return renderer || (renderer = createRenderer(RendererOptions));
    }
    /**
     * 创建并生成 app 实例
     */
    const createApp = (...args) => {
        const app = ensureRenderer().createApp(...args);
        // 获取到 mount 挂载方法
        const { mount } = app;
        // 对该方法进行重构，标准化 container，在重新触发 mount 进行挂载
        app.mount = (containerOrSelector) => {
            const container = normalizeContainer(containerOrSelector);
            if (!container)
                return;
            mount(container);
        };
        return app;
    };
    /**
     * 导出render
     * @param args
     */
    const render = (...args) => {
        ensureRenderer().render(...args);
    };
    /**
     * 标准化 container 容器
     */
    function normalizeContainer(container) {
        if (isString(container)) {
            const res = document.querySelector(container);
            return res;
        }
        return container;
    }

    /**
     * @判断代码是否只有一个根标签
     * @param root
     * @param child
     * @returns
     */
    function isSingleElementRoot(root, child) {
        const { children } = root;
        return children.length === 1 && child.type === NodeTypes.ELEMENT;
    }

    const CREATE_ELEMENT_VNODE = Symbol('createElementVNode');
    const CREATE_VNODE = Symbol('createVNode');
    const TO_DISPLAY_STRING = Symbol('toDisplayString');
    const CREATE_COMMENT = Symbol(`createCommentVNode`);
    /**
     * @保存节点处理方法
     * @用来标注节点要经过哪些处理流程
     */
    const helperNameMap = {
        [CREATE_ELEMENT_VNODE]: 'createElementVNode',
        [CREATE_VNODE]: 'createVNode',
        [TO_DISPLAY_STRING]: 'toDisplayString',
        [CREATE_COMMENT]: 'createCommentVNode'
    };

    /**
     * 返回VNode生成函数
     * @param ssr
     * @param isComponent
     */
    function getVNodeHelper(ssr, isComponent) {
        return ssr || isComponent ? CREATE_VNODE : CREATE_ELEMENT_VNODE;
    }
    /**
     * 是否为 v-slot
     */
    function isVSlot(p) {
        return p.type === NodeTypes.DIRECTIVE && p.name === 'slot';
    }
    /**
     * 返回 vnode 节点
     */
    function getMemoedVNodeCall(node) {
        return node;
    }
    /**
     * 填充 props
     */
    function injectProp(node, prop) {
        let propsWithInjection;
        let props = node.type === NodeTypes.VNODE_CALL ? node.props : node.arguments[2];
        if (props == null || isString(props)) {
            propsWithInjection = createObjectExpression([prop]);
        }
        else if (props.type === NodeTypes.JS_OBJECT_EXPRESSION) {
            props.properties.unshift(prop);
            propsWithInjection = props;
        }
        else {
            propsWithInjection = createObjectExpression([prop]);
        }
        if (node.type === NodeTypes.VNODE_CALL) {
            node.props = propsWithInjection;
        }
    }
    /**
     * 创建对象表达式节点
     */
    function createObjectExpression(properties) {
        return {
            type: NodeTypes.JS_OBJECT_EXPRESSION,
            loc: {},
            properties
        };
    }

    /**
     * @将ast转化为js的ast
     * @root传入AST对象
     * @option
     */
    function transform(root, option) {
        const context = createTransformContext(root, option);
        traverseNode(root, context);
        createRootCodegen(root);
        root.helpers = [...context.helpers.keys()];
        root.components = [];
        root.directives = [];
        root.imports = [];
        root.temps = [];
        root.cached = [];
    }
    /**
     * @创建transformContext对象
     * @param root
     * @param param1
     * @returns
     */
    function createTransformContext(root, { nodeTransforms = [] }) {
        const context = {
            nodeTransforms,
            root,
            helpers: new Map(),
            currentNode: root,
            parent: null,
            childIndex: 0,
            helper(name) {
                const count = context.helpers.get(name) || 0;
                context.helpers.set(name, count + 1);
                return name;
            },
            replaceNode(node) {
                context.parent.children[context.childIndex] = context.currentNode = node;
            }
        };
        return context;
    }
    function traverseNode(node, context) {
        context.currentNode = node;
        // 获取每个node的transform转换方法
        const { nodeTransforms } = context;
        const exitFns = [];
        for (let i = 0; i < nodeTransforms.length; i++) {
            const onExit = nodeTransforms[i](node, context);
            if (onExit) {
                // 指令的 transforms 返回为 数组，所以需要解构
                if (isArray(onExit)) {
                    exitFns.push(...onExit);
                }
                else {
                    exitFns.push(onExit);
                }
            }
            // 因为触发了 replaceNode，可能会导致 context.currentNode 发生变化，所以需要在这里校正
            if (!context.currentNode) {
                // 节点已删除
                return;
            }
            else {
                // 节点更换
                node = context.currentNode;
            }
        }
        // 根据node.type选择不同的处理
        switch (node.type) {
            case NodeTypes.IF_BRANCH:
            case NodeTypes.ELEMENT:
            case NodeTypes.ROOT:
                traverseChildren(node, context);
                break;
            case NodeTypes.INTERPOLATION:
                context.helper(TO_DISPLAY_STRING);
                break;
            // v-if 指令处理
            case NodeTypes.IF:
                for (let i = 0; i < node.branches.length; i++) {
                    traverseNode(node.branches[i], context);
                }
                break;
        }
        context.currentNode = node;
        let i = exitFns.length;
        while (i--) {
            exitFns[i]();
        }
    }
    function traverseChildren(parent, context) {
        parent.children.forEach((node, index) => {
            context.parent = parent;
            context.childIndex = index;
            traverseNode(node, context);
        });
    }
    function createRootCodegen(root) {
        const { children } = root;
        // 一个根节点的处理
        if (children.length === 1) {
            const child = children[0];
            if (isSingleElementRoot(root, child) && child.codegenNode) {
                const codegenNode = child.codegenNode;
                root.codegenNode = codegenNode;
            }
        }
    }
    /**
     * 针对于指令的处理
     * @param name 正则。匹配具体的指令
     * @param fn 指令的具体处理方法，通常为闭包函数
     * @returns 返回一个闭包函数
     */
    function createStructuralDirectiveTransform(name, fn) {
        const matches = isString(name)
            ? (n) => n === name
            : (n) => name.test(n);
        return (node, context) => {
            if (node.type === NodeTypes.ELEMENT) {
                const { props } = node;
                // 结构的转换与 v-slot 无关
                if (node.tagType === ElementTypes.TEMPLATE && props.some(isVSlot)) {
                    return;
                }
                // 存储转化函数的数组
                const exitFns = [];
                // 遍历所有的 props
                for (let i = 0; i < props.length; i++) {
                    const prop = props[i];
                    // 仅处理指令，并且该指令要匹配指定的正则
                    if (prop.type === NodeTypes.DIRECTIVE && matches(prop.name)) {
                        // 删除结构指令以避免无限递归
                        props.splice(i, 1);
                        i--;
                        // fn 会返回具体的指令函数
                        const onExit = fn(node, prop, context);
                        // 存储到数组中
                        if (onExit)
                            exitFns.push(onExit);
                    }
                }
                // 返回包含所有函数的数组
                return exitFns;
            }
        };
    }

    /**
     *
     * @param children
     * @param loc
     * @returns 返回对象
     */
    function createCompoundEXpression(children, loc) {
        return {
            type: NodeTypes.COMPOUND_EXPRESSION,
            loc,
            children
        };
    }
    function createVNodeCall(context, tag, props, children) {
        if (context) {
            context.helper(CREATE_ELEMENT_VNODE);
        }
        return {
            type: NodeTypes.VNODE_CALL,
            tag,
            props,
            children
        };
    }
    /**
     * 创建调用表达式的节点
     */
    function createCallExpression(callee, args) {
        return {
            type: NodeTypes.JS_CALL_EXPRESSION,
            loc: {},
            callee,
            arguments: args
        };
    }
    /**
     * 创建条件表达式的节点
     */
    function createConditionalExpression(test, consequent, alternate, newline = true) {
        return {
            type: NodeTypes.JS_CONDITIONAL_EXPRESSION,
            test,
            consequent,
            alternate,
            newline,
            loc: {}
        };
    }
    /**
     * 创建简单的表达式节点
     */
    function createSimpleExpression(content, isStatic) {
        return {
            type: NodeTypes.SIMPLE_EXPRESSION,
            loc: {},
            content,
            isStatic
        };
    }
    /**
     * 创建对象属性节点
     */
    function createObjectProperty(key, value) {
        return {
            type: NodeTypes.JS_PROPERTY,
            loc: {},
            key: isString(key) ? createSimpleExpression(key, true) : key,
            value
        };
    }

    /**
     * @transformElement是做什么的
     * 返回一个函数
     */
    const transformElement = (node, context) => {
        return function postTransformElement() {
            node = context.currentNode;
            if (node.type !== NodeTypes.ELEMENT) {
                return;
            }
            const { tag } = node;
            // vnodeTag = "div"
            let vnodeTag = `"${tag}"`;
            let vnodeProps = [];
            let vnodeChildren = node.children;
            node.codegenNode = createVNodeCall(context, vnodeTag, vnodeProps, vnodeChildren);
        };
    };

    /**
     * @transformText不理解是什么作用
     * @param node
     * @param context
     * @returns 一个函数
     */
    const transformText = (node, context) => {
        if (node.type === NodeTypes.ROOT ||
            node.type === NodeTypes.ELEMENT ||
            node.type === NodeTypes.FOR ||
            node.type === NodeTypes.IF_BRANCH) {
            return () => {
                const children = node.children;
                let currentContainer;
                for (let i = 0; i < children.length; i++) {
                    const child = children[i];
                    if (isText(child)) {
                        for (let j = i + 1; j < children.length; j++) {
                            const next = children[j];
                            // 当前节点child和next都是text
                            if (isText(next)) {
                                if (!currentContainer) {
                                    currentContainer = children[i] = createCompoundEXpression([child], child.loc);
                                }
                                currentContainer.children.push(`+`, next);
                                children.splice(j, 1);
                                j--;
                            }
                            else {
                                //next不是text
                                currentContainer = undefined;
                                break;
                            }
                        }
                    }
                }
            };
        }
    };

    /**
     * transformIf === exitFns。内部保存了所有 v-if、v-else、else-if 的处理函数
     */
    const transformIf = createStructuralDirectiveTransform(/^(if|else|else-if)$/, (node, dir, context) => {
        return processIf(node, dir, context, (ifNode, branch, isRoot) => {
            // TODO: 目前无需处理兄弟节点情况
            let key = 0;
            // 退出回调。当所有子节点都已完成时，完成codegenNode
            return () => {
                if (isRoot) {
                    ifNode.codegenNode = createCodegenNodeForBranch(branch, key, context);
                }
            };
        });
    });
    /**
     * v-if 的转化处理
     */
    function processIf(node, dir, context, processCodegen) {
        // 仅处理 v-if
        if (dir.name === 'if') {
            // 创建 branch 属性
            const branch = createIfBranch(node, dir);
            // 生成 if 指令节点，包含 branches
            const ifNode = {
                type: NodeTypes.IF,
                loc: node.loc,
                branches: [branch]
            };
            // 切换 currentVNode，即：当前处理节点为 ifNode
            context.replaceNode(ifNode);
            // 生成对应的 codegen 属性
            if (processCodegen) {
                return processCodegen(ifNode, branch, true);
            }
        }
    }
    /**
     * 创建 if 指令的 branch 属性节点
     */
    function createIfBranch(node, dir) {
        return {
            type: NodeTypes.IF_BRANCH,
            loc: node.loc,
            condition: dir.exp,
            children: [node]
        };
    }
    /**
     * 生成分支节点的 codegenNode
     */
    function createCodegenNodeForBranch(branch, keyIndex, context) {
        if (branch.condition) {
            return createConditionalExpression(branch.condition, createChildrenCodegenNode(branch, keyIndex), 
            // 以注释的形式展示 v-if.
            createCallExpression(context.helper(CREATE_COMMENT), ['"v-if"', 'true']));
        }
        else {
            return createChildrenCodegenNode(branch, keyIndex);
        }
    }
    /**
     * 创建指定子节点的 codegen 节点
     */
    function createChildrenCodegenNode(branch, keyIndex) {
        const keyProperty = createObjectProperty(`key`, createSimpleExpression(`${keyIndex}`, false));
        const { children } = branch;
        const firstChild = children[0];
        const ret = firstChild.codegenNode;
        const vnodeCall = getMemoedVNodeCall(ret);
        // 填充 props
        injectProp(vnodeCall, keyProperty);
        return ret;
    }

    // symbol Symbol
    const aliasHelper = (s) => `${helperNameMap[s]}:_${helperNameMap[s]}`;
    /**
     * @生成Render函数
     */
    function generate(ast) {
        const context = createCodegenContext(ast);
        // 获取方法
        const { push, newline, indent, deindent } = context;
        genFunctionPreamble(context);
        const functionName = `render`;
        const args = ['_ctx', '_cache'];
        const signature = args.join(',');
        push(`function ${functionName}(${signature}){`);
        indent();
        push(`with (_ctx){`);
        indent();
        const hasHelpers = ast.helpers.length > 0;
        if (hasHelpers) {
            push(`const { ${ast.helpers.map(aliasHelper).join(',')}}=Vue`);
            push(`\n`);
            newline();
        }
        newline();
        push(`return `);
        if (ast.codegenNode) {
            genNode(ast.codegenNode, context);
        }
        else {
            push(`null`);
        }
        deindent();
        push(`}`);
        deindent();
        push(`}`);
        return {
            ast,
            code: context.code
        };
    }
    /**
     * @codegenContext的构建
     */
    function createCodegenContext(ast) {
        const context = {
            code: ``,
            runtimeGlobalName: 'Vue',
            source: ast.loc.source,
            // indent 缩进
            indentLevel: 0,
            helper(key) {
                return `_${helperNameMap[key]}`;
            },
            push(code) {
                context.code += code;
            },
            /**
             * 换行
             */
            newline() {
                newline(context.indentLevel);
            },
            /**
             * 缩进 + 换行
             */
            indent() {
                newline(++context.indentLevel);
            },
            /**
             * 取消缩进 + 换行
             */
            deindent() {
                newline(--context.indentLevel);
            }
        };
        function newline(n) {
            context.code += `\n` + ` `.repeat(n);
        }
        return context;
    }
    /**
     * 生成const _Vue=...
     */
    function genFunctionPreamble(context) {
        const { push, newline, runtimeGlobalName } = context;
        const VueBinding = runtimeGlobalName;
        push(`const _Vue=${VueBinding}\n`);
        newline();
        push(`return `);
    }
    /**
     *
     */
    function genNode(node, context) {
        switch (node.type) {
            case NodeTypes.ELEMENT:
                genNode(node.codegenNode, context);
                break;
            case NodeTypes.IF:
                genNode(node.codegenNode, context);
                break;
            // 复合表达式
            case NodeTypes.SIMPLE_EXPRESSION:
                genExpression(node, context);
                break;
            // 
            case NodeTypes.INTERPOLATION:
                genInterpolation(node, context);
                break;
            // 处理{{}}
            case NodeTypes.COMPOUND_EXPRESSION:
                genCompoundExpression(node, context);
                break;
            case NodeTypes.VNODE_CALL:
                genVNodeCall(node, context);
                break;
            case NodeTypes.TEXT:
                genText(node, context);
                break;
            // JS调用表达式的处理
            case NodeTypes.JS_CALL_EXPRESSION:
                genCallExpression(node, context);
                break;
            // JS条件表达式的处理
            case NodeTypes.JS_CONDITIONAL_EXPRESSION:
                genConditionalExpression(node, context);
                break;
            // 在 genNode 的 switch 中加上
            case NodeTypes.JS_OBJECT_EXPRESSION:
                genObjectExpression(node, context);
                break;
        }
    }
    function genObjectExpression(node, context) {
        const { push } = context;
        const { properties } = node;
        if (!properties.length) {
            push(`{}`);
            return;
        }
        push(`{ `);
        for (let i = 0; i < properties.length; i++) {
            const { key, value } = properties[i];
            // key
            genExpression(key, context);
            push(`: `);
            // value
            genNode(value, context);
            if (i < properties.length - 1) {
                push(`, `);
            }
        }
        push(` }`);
    }
    function genText(node, context) {
        context.push(JSON.stringify(node.content), node);
    }
    function genVNodeCall(node, context) {
        const { push, helper } = context;
        const { tag, props, children, patchFlag, dynamicProps, isComponent } = node;
        const callHelper = getVNodeHelper(context.isSSR, isComponent);
        // push方法不对
        push(helper(callHelper) + `(`, node);
        const args = genNullableArgs([tag, props, children, patchFlag, dynamicProps]);
        genNodeList(args, context);
        push(`)`);
    }
    function genNullableArgs(args) {
        let i = args.length;
        while (i--) {
            if (args[i] !== null)
                break;
        }
        return args.slice(0, i + 1).map((arg) => arg || `null`);
    }
    function genNodeList(nodes, context) {
        const { push, newline } = context;
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            if (isString(node)) {
                push(node);
            }
            else if (isArray(node)) {
                genNodeListAsArray(node, context);
            }
            else {
                genNode(node, context);
            }
            if (i < nodes.length - 1) {
                push(', ');
            }
        }
    }
    function genNodeListAsArray(nodes, context) {
        context.push(`[`);
        genNodeList(nodes, context);
        context.push(']');
    }
    function genCompoundExpression(node, context) {
        for (let i = 0; i < node.children.length; i++) {
            const child = node.children[i];
            if (isString(child)) {
                context.push(child);
            }
            else {
                genNode(child, context);
            }
        }
    }
    function genExpression(node, context) {
        const { content, isStatic } = node;
        context.push(isStatic ? JSON.stringify(content) : content, node);
    }
    function genInterpolation(node, context) {
        const { push, helper } = context;
        push(`${helper(TO_DISPLAY_STRING)}(`);
        genNode(node.content, context);
        push(`)`);
    }
    /**
     * JS调用表达式的处理
     */
    function genCallExpression(node, context) {
        const { push, helper } = context;
        const callee = isString(node.callee) ? node.callee : helper(node.callee);
        push(callee + `(`, node);
        genNodeList(node.arguments, context);
        push(`)`);
    }
    /**
     * JS条件表达式的处理。
     * 例如：
     *  isShow
            ? _createElementVNode("h1", null, ["你好，世界"])
            : _createCommentVNode("v-if", true),
     */
    function genConditionalExpression(node, context) {
        const { test, consequent, alternate, newline: needNewline } = node;
        const { push, indent, deindent, newline } = context;
        if (test.type === NodeTypes.SIMPLE_EXPRESSION) {
            // 写入变量
            genExpression(test, context);
        }
        // 换行
        needNewline && indent();
        // 缩进++
        context.indentLevel++;
        // 写入空格
        needNewline || push(` `);
        // 写入 ？
        push(`? `);
        // 写入满足条件的处理逻辑
        genNode(consequent, context);
        // 缩进 --
        context.indentLevel--;
        // 换行
        needNewline && newline();
        // 写入空格
        needNewline || push(` `);
        // 写入:
        push(`: `);
        // 判断 else 的类型是否也为 JS_CONDITIONAL_EXPRESSION
        const isNested = alternate.type === NodeTypes.JS_CONDITIONAL_EXPRESSION;
        // 不是则缩进++
        if (!isNested) {
            context.indentLevel++;
        }
        // 写入 else （不满足条件）的处理逻辑
        genNode(alternate, context);
        // 缩进--
        if (!isNested) {
            context.indentLevel--;
        }
        // 控制缩进 + 换行
        needNewline && deindent();
    }

    function baseCompile(template, option = {}) {
        const ast = baseParse(template);
        // ast对象
        transform(ast, extend(option, { nodeTransforms: [transformElement, transformText, transformIf] }));
        console.log(ast);
        return generate(ast);
    }

    // import { createVNode } from "packages/runtime-core/src/vnode";
    function compile(template, options) {
        return baseCompile(template, options);
    }

    /**
     * @将compile生成的函数字符串变成函数导出到vue/src/index.ts
     * @param template
     * @param options
     * @returns
     */
    function compileToFunction(template, options) {
        const { code } = compile(template, options);
        // new Function(args:string[])
        const render = new Function(code)();
        return render;
    }
    /**
     * 注册 compiler
     */
    registerRuntimeCompiler(compileToFunction);

    exports.Comment = Comment$1;
    exports.Fragment = Fragment;
    exports.Text = Text$1;
    exports.compile = compileToFunction;
    exports.computed = computed;
    exports.createApp = createApp;
    exports.createCommentVNode = createCommentVNode;
    exports.createElementVNode = createVNode;
    exports.effect = effect;
    exports.h = h;
    exports.quenePreFlushCb = quenePreFlushCb;
    exports.reactive = reactive;
    exports.ref = ref;
    exports.render = render;
    exports.toDisplayString = toDisplayString;
    exports.watch = watch;

    return exports;

})({});
//# sourceMappingURL=vue.js.map
