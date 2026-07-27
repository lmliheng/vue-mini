/**
 * @将ast转化为js的ast
 * @root传入AST对象
 * @option
 */
export declare function transform(root: any, option: any): void;
export interface TransformContext {
    root: any;
    parent: ParentNode | null;
    childIndex: Number;
    currentNode: any;
    helpers: Map<symbol, number>;
    helper<T extends symbol>(name: T): T;
    nodeTransforms: any[];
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
