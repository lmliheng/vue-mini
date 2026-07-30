import { TransformContext } from "../transform";
/**
 * transformIf === exitFns。内部保存了所有 v-if、v-else、else-if 的处理函数
 */
export declare const transformIf: (node: any, context: any) => any;
/**
 * v-if 的转化处理
 */
export declare function processIf(node: any, dir: any, context: TransformContext, processCodegen?: (node: any, branch: any, isRoot: boolean) => (() => void) | undefined): (() => void) | undefined;
