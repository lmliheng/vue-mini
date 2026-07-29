import { CREATE_ELEMENT_VNODE } from "./runtimeHelpers";
import { NodeTypes } from "./parse";

/**
 * 
 * @param children 
 * @param loc 
 * @returns 返回对象
 */
export function createCompoundEXpression(children, loc) {
    return {
        type: NodeTypes.COMPOUND_EXPRESSION,
        loc,
        children
    }
}

export function createVNodeCall(context, tag, props?, children?) {
    if (context) {
        context.helper(CREATE_ELEMENT_VNODE)
    }
    return {
        type: NodeTypes.VNODE_CALL,
        tag,
        props,
        children
    }
}