/**
 * @将ast转化为js的ast
 * @root传入AST对象
 * @option
 */
export declare function transform(root: any, option: any): void;
/**
 * @transform上下文
 */
export interface TransformContext {
    root: any;
    parent: ParentNode | null;
    childIndex: number;
    currentNode: any;
    helpers: Map<symbol, number>;
    helper<T extends symbol>(name: T): T;
    nodeTransforms: any[];
    replaceNode(node: any): void;
}
/**
 * @创建transformContext对象
 * @param root
 * @param param1
 * @returns
 */
export declare function createTransformContext(root: any, { nodeTransforms }: {
    nodeTransforms?: never[] | undefined;
}): TransformContext;
export declare function traverseNode(node: any, context: TransformContext): void;
export declare function traverseChildren(parent: any, context: TransformContext): void;
/**
 * 针对于指令的处理
 * @param name 正则。匹配具体的指令
 * @param fn 指令的具体处理方法，通常为闭包函数
 * @returns 返回一个闭包函数
 */
export declare function createStructuralDirectiveTransform(name: string | RegExp, fn: any): (node: any, context: any) => any;
