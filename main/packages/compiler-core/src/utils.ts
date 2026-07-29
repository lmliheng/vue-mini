
/**
 * 返回VNode生成函数
 * @param ssr 
 * @param isComponent 
 */
export function getVNodeHelper(ssr: boolean, isComponent: boolean) {
    return ssr || isComponent ? CREATE_VNODE : CREATE_ELEMENT_VNODE
}