import { NodeTypes } from "./parse";
/**
 *
 * @param children
 * @param loc
 * @returns 返回对象
 */
export declare function createCompoundEXpression(children: any, loc: any): {
    type: NodeTypes;
    loc: any;
    children: any;
};
export declare function createVNodeCall(context: any, tag: any, props?: any, children?: any): {
    type: NodeTypes;
    tag: any;
    props: any;
    children: any;
};
/**
 * 创建调用表达式的节点
 */
export declare function createCallExpression(callee: any, args: any): {
    type: NodeTypes;
    loc: {};
    callee: any;
    arguments: any;
};
/**
 * 创建条件表达式的节点
 */
export declare function createConditionalExpression(test: any, consequent: any, alternate: any, newline?: boolean): {
    type: NodeTypes;
    test: any;
    consequent: any;
    alternate: any;
    newline: boolean;
    loc: {};
};
/**
 * 创建简单的表达式节点
 */
export declare function createSimpleExpression(content: any, isStatic: any): {
    type: NodeTypes;
    loc: {};
    content: any;
    isStatic: any;
};
/**
 * 创建对象属性节点
 */
export declare function createObjectProperty(key: any, value: any): {
    type: NodeTypes;
    loc: {};
    key: any;
    value: any;
};
