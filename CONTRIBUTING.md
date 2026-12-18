# 参与开发

建议使用 Node.js 24.22 以上的 24.x 版本、npm、Git 和两个客户端。首次执行 `npm ci --ignore-scripts`。修改平台差异时编辑 adapters 和 scripts，中文技能和工作流说明维护在 adapters/zh.json，索引由构建生成。保持 upstream 快照原样，禁止手改 plugins 产物。

先为用户可观察的行为添加测试，再运行以下检查。

```bash
npm run build
npm run typecheck
npm run validate
npm test
npm run smoke
```

安装测试会在临时目录中操作两个 CLI，无须提供模型密钥。真实模型验收需要授权、客户端登录和模型额度，使用独立测试项目。报告中区分已通过、受限、失败和未测。提交时包含生成结果、对应文档、来源及验证记录。同步流程见[维护说明](docs/upstream-sync.md)。
