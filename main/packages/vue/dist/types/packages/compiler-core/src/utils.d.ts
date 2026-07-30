import { CREATE_ELEMENT_VNODE, CREATE_VNODE } from "./runtimeHelpers";
import { NodeTypes } from "./parse";
/**
 * 返回VNode生成函数
 * @param ssr
 * @param isComponent
 */
export declare function getVNodeHelper(ssr: boolean, isComponent: boolean): typeof CREATE_ELEMENT_VNODE | typeof CREATE_VNODE;
/**
 * 是否为 v-slot
 */
export declare function isVSlot(p: any): boolean;
/**
 * 返回 vnode 节点
 */
export declare function getMemoedVNodeCall(node: any): any;
/**
 * 填充 props
 */
export declare function injectProp(node: any, prop: any): void;
/**
 * 创建对象表达式节点
 */
export declare function createObjectExpression(properties: any): {
    type: NodeTypes;
    loc: {};
    properties: any;
};
