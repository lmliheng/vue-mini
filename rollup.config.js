const resolve = require('@rollup/plugin-node-resolve');
const commonjs = require('@rollup/plugin-commonjs');
const typescript = require('@rollup/plugin-typescript')

module.exports = {
    input: 'packages/vue/src/index.ts',
    output: [
        {
            sourcemap: true,
            file: 'dist/vue.js',
            format: 'iife',
            name: 'Vue'
        },
    ],
    plugins: [
        resolve(),
        commonjs(),
        typescript({
            sourceMap: true,  // 保持 true，与 tsconfig 一致
            declaration: true,
            declarationDir: 'dist/type'  // 指定声明文件输出目录
        })
    ],
    external: [],
};