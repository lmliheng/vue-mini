
export interface ParserContext {
    source: string
}

/**
 * parse
 * 生成AST
 * 
 * 再转化为js AST
 */

export function baseParse(content: string) {
    // 生成ParserContext
    const context = createParserContext(content)
    // 解析context
    const children = parseChildren(context, [])
    return createRoot(children)
}

function createParserContext(content: string): ParserContext {
    return {
        source: content
    }
}


export function createRoot(children) {
    return {
        type: NodeTypes.ROOT,
        children,
        loc: {}
    }
}


/**
 * @节点类型
 */
export enum NodeTypes {
    ROOT,
    ELEMENT,
    TEXT,
    COMMENT,
    SIMPLE_EXPRESSION,
    INTERPOLATION,
    ATTRIBUTE,
    DIRECTIVE,
    // containers
    COMPOUND_EXPRESSION,
    IF,
    IF_BRANCH,
    FOR,
    TEXT_CALL,
    // codegen
    VNODE_CALL,
    JS_CALL_EXPRESSION,
    JS_OBJECT_EXPRESSION,
    JS_PROPERTY,
    JS_ARRAY_EXPRESSION,
    JS_FUNCTION_EXPRESSION,
    JS_CONDITIONAL_EXPRESSION,
    JS_CACHE_EXPRESSION,

    // ssr codegen
    JS_BLOCK_STATEMENT,
    JS_TEMPLATE_LITERAL,
    JS_IF_STATEMENT,
    JS_ASSIGNMENT_EXPRESSION,
    JS_SEQUENCE_EXPRESSION,
    JS_RETURN_STATEMENT,
}
export enum ElementTypes {
    ELEMENT,

    COMPONENT,
    // 插槽
    SLOT,
    //template
    TEMPLATE,
}

const enum TagType {
    Start,
    End
}

/**
 * 对标签处理的入口函数
 * 有parseChildren和parseTag函数
 */
// NOTE: context: ParserContext
function parseElement(context, ancestors) {
    const element = parseTag(context, TagType.Start)
    ancestors.push(element)
    const children = parseChildren(context, ancestors)
    ancestors.pop()
    element.children = children
    if (startWithEndTagOpen(context.source, element.tag)) {
        parseTag(context, TagType.End)
    }
    // 处理完后返回element
    return element
}

/**
 * 解析标签
 */
function parseTag(context: any, type: TagType): any {
    // NOTE： 这个正则表达式是什么意思
    const match: any = /^<\/?([a-z][^\r\n\t\f />]*)/i.exec(context.source)
    const tag = match[1]
    advanceBy(context, match[0].length)

    // 处理指令
    advanceSpaces(context)
    let props = parseAttributes(context, type)

    // 结束标签
    let isSelfClosing = startWith(context.source, '/>')
    advanceBy(context, isSelfClosing ? 2 : 1)

    let tagType = ElementTypes.ELEMENT

    return {
        type: NodeTypes.ELEMENT,
        tag,
        tagType,
        // 属性的解析 这里面包括指令
        props
    }
}

/**
 * 核心函数
 */
function parseChildren(context: ParserContext, ancestors) {
    const nodes = []

    //NOTE : 这个while做了什么
    while (!isEnd(context, ancestors)) {
        const s = context.source
        let node

        if (startWith(s, '{{')) {// 处理插值表达式
            node = parseInterpolation(context)

        } else if (s[0] === '<') {
            if (/[a-z]/i.test(s[1] as string)) {
                node = parseElement(context, ancestors)
            }

        }
        // 如果node不存在，那么tokens是文本节点
        if (!node) {
            node = parseText(context)
        }
        pushNode(nodes, node)

    }

    return nodes
}


/**
 * @advanceBy
 * 起到一种状态的转变，在多个函数里使用，表示context.source的不断截短
 * 对context的source属性 从numberofcharacters到末尾的索引截取
 */
function advanceBy(context, numberOfCharacters: number): void {
    const { source } = context
    context.source = source.slice(numberOfCharacters)
}
/**
 * @处理div和v-if中间的空格
 */
function advanceSpaces(context: ParserContext) {
    const match = /^[\t\r\n\f ]+/.exec(context.source)
    if (match) {
        advanceBy(context, match[0].length)
    }
}

/**
 * @解析props
 */
function parseAttributes(context, type) {
    // 解析后的props
    let props: any[] = []
    // 属性名
    const attributeNames = new Set<string>()
    while (
        context.source.length > 0 &&
        !startWith(context.source, '>') &&
        !startWith(context.source, '/>')
    ) {
        const attr = parseAttribute(context, attributeNames)
        if (type === TagType.Start) {
            props.push(attr)
        }
        advanceSpaces(context)

    }
    return props
}
/**
 * @解析props
 */
function parseAttribute(context, nameSet: Set<string>) {
    // 获取属性名
    const match = /^[^\t\r\n\f />][^\t\r\n\f />=]*/.exec(context.source)! // 不为null

    const name = match[0]
    nameSet.add(name)
    advanceBy(context, name.length)
    let value: any = undefined
    if (/^[\t\r\n\f ]*=/.test(context.source)) {
        advanceSpaces(context)
        advanceBy(context, 1)
        advanceSpaces(context)
        value = parseAttributeValue(context)
    }
    // 针对v- 指令
    if (/^(v-[A-Za-z0-9-]|:|\.|@|#)/.test(name)) {
        // 获取指令名称
        const match =
            /(?:^v-([a-z0-9-]+))?(?:(?::|^\.|^@|^#)(\[[^\]]+\]|[^\.]+))?(.+)?$/i.exec(
                name
            )!

        // 指令名。v-if 则获取 if
        let dirName = match[1]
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
        }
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
    }
}

/**
 * 获取属性（attr）的 value
 */
function parseAttributeValue(context: ParserContext) {
    let content = ''

    // 判断是单引号还是双引号
    const quote = context.source[0]
    const isQuoted = quote === `"` || quote === `'`
    // 引号处理
    if (isQuoted) {
        advanceBy(context, 1)
        // 获取结束的 index
        const endIndex = context.source.indexOf(quote)
        // 获取指令的值。例如：v-if="isShow"，则值为 isShow
        if (endIndex === -1) {
            content = parseTextData(context, context.source.length)
        } else {
            content = parseTextData(context, endIndex)
            advanceBy(context, 1)
        }
    }

    return { content, isQuoted, loc: {} }
}



/**
 * 从<结束,
 * 
 */
function parseText(context) {
    const endTokens = ['<', '{{']
    let endIndex = context.source.length

    // 找到最后一个结束标志，如果是...<{{...，得到{{的索引
    for (let i = 0; i < endTokens.length; i++) {
        const index = context.source.indexOf(endTokens[i], 1)
        if (index !== -1 && endIndex > index) {
            endIndex = index
        }

    }
    const content = parseTextData(context, endIndex)
    return {
        type: NodeTypes.TEXT,
        content

    }

}

function parseTextData(context: ParserContext, length: number): string {
    const rawText = context.source.slice(0, length)
    // context.source 后移length单位长度
    advanceBy(context, length)
    return rawText
}

/**
 * startwith
 * 也就是startswith
 */
function startWith(source: string, searchString): boolean {
    return source.startsWith(searchString)
}

/**
 * 
 * ancestors是什么,是一个数组
 */
// context: ParserContext
function isEnd(context: ParserContext, ancestors): boolean {
    const s = context.source
    if (startWith(s, '</')) {
        for (let i = ancestors.length - 1; i >= 0; i--) {
            if (startWithEndTagOpen(s, ancestors[i].tag)) {
                return true
            }
        }
    }
    return !s
}

/**
 * 
 */
function startWithEndTagOpen(source: string, tag: string): boolean {
    return ((startWith(source, '</')) &&
        (source.slice(2, 2 + tag.length).toLowerCase() === tag.toLowerCase()) &&
        (/[\t\r\n\f />]/.test(source[2 + tag.length] || '>')))
}


function pushNode(nodes, node): void {
    nodes.push(node)
}

/**
 * @处理interpolation数据
 */
function parseInterpolation(context: ParserContext) {
    const [open, close] = ['{{', '}}']
    advanceBy(context, 2)// open.length

    const closeIndex = context.source.indexOf(close)
    const preTrimContent = parseTextData(context, closeIndex)
    const content = preTrimContent.trim()
    advanceBy(context, 2)
    return {
        type: NodeTypes.INTERPOLATION,
        content: {
            type: NodeTypes.SIMPLE_EXPRESSION,
            isStatic: false,
            content
        }
    }

}