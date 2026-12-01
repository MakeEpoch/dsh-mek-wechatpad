# 安装到 DSH Web

同一个 Web profile 安装 `dsh-mek-im-base` 和所需的连接包。基础包提供「设置 → 微信」和侧栏分组。连接包各自有 DSH 插件条目，可以单独启用或停用。

## 构建

在源码根目录运行：

```bash
npm ci
npm run build
npm test
npm run test:package
npm pack --workspaces --pack-destination /tmp
```

## 安装和启用

把基础包和所需的连接包一次加入 profile：

```bash
dsh plugin --profile web add -w \
  file:/tmp/dsh-mek-im-base-0.2.0.tgz \
  file:/tmp/dsh-mek-im-wechatpad-0.2.0.tgz \
  file:/tmp/dsh-mek-im-ilink-0.2.0.tgz --ignore-scripts
```

确认 `profiles/web/package.json` 的 `dsh.profile.bundles` 选中了已安装的包。安装全部三个包时，也可以在源码根目录执行 `npm run install:dsh:web`，脚本会打包、备份 profile 文件并写入 bundle 列表。启动 Web 或重启现有实例后，在「设置 → 微信」配置连接。

同一 profile 可启用 `dsh-mek-events`，让侧栏通过共享 SSE 接收会话分组变化。无 MEK Events 时，侧栏定时读取目录。扫码和连接状态在设置页独立刷新。

## 数据位置

- 基础包的会话索引、聊天目录、Bot 绑定和 Pad 群状态存于 `DSH_HOME/mek-im/`。设置写入 ID 为 `mek-im-base` 的 profile 配置条目。
- iLink 默认账号目录为 `DSH_HOME/mek-im-ilink/accounts/`，包含扫码凭据与回复凭证、游标、去重记录。保留这些文件的私有权限。
- DSH 会话历史和会话工作目录继续由 DSH 管理。

## 卸载

使用 DSH 插件管理器卸载对应连接包，或运行：

```bash
dsh plugin --profile web remove dsh-mek-im-wechatpad --ignore-scripts
```

移除相应 bundle 声明后重启 DSH。卸载基础包前先卸载剩余连接包。插件数据可保留用于恢复。
