import { CREATE_ELEMENT_VNODE, CREATE_VNODE } from "./runtimeHelpers";
/**
 * 返回VNode生成函数
 * @param ssr
 * @param isComponent
 */
export declare function getVNodeHelper(ssr: boolean, isComponent: boolean): typeof CREATE_ELEMENT_VNODE | typeof CREATE_VNODE;
