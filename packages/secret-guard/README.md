# dsh-secret-guard

DeepSeek Harness 的手动秘密保护插件。把输入框中选中的文本保存到本机系统钥匙串，用 `⟦DSH_SECRET_…⟧` 占位符替换；Agent 历史与后续模型请求只保留占位符，本地 UI 可按需显示原文。

## 功能

- 无选区时保持简洁；输入框出现有效选区后显示「脱敏」，只提供「仅本会话」和「全局」两个紧凑选项。
- 新占位符为 `⟦S_xxxxxxxx⟧`，并继续兼容旧的 `⟦DSH_SECRET_…⟧`。
- 输入框和历史消息都显示模型实际收到的短 token；点击整颗彩色 chip 显示原文，再次点击恢复占位符。
- 输入框使用 DSH 原生原子引用 chip，本地预览关闭后立即清除明文。
- 管理页以表格展示原文、占位符、作用域、创建时间、保护次数和操作；支持单条或一键显示/隐藏全部原文。
- 会话级规则显示会话名称，点击后通过 DSH 原生导航直接打开对应会话；全局规则单独标识。
- 最近活动参考 magpie：只展示实际发送给模型的脱敏片段，保留占位符前后各 56 个字符并高亮占位符；可展开「你看到的文本 / 模型收到的文本」对比，本地查看和删除不产生展示记录。
- 删除未发送的占位符，或原子 chip 插入失败时，自动清理对应秘密；发送成功后保留规则供后续恢复。
- 会话秘密只能由所属会话恢复；全局秘密可跨会话脱敏和恢复。
- 秘密值进入 `@napi-rs/keyring`；`metadata.json` 只保存占位符、别名、作用域和时间。
- 非文本内容块保持原样。

## 构建

```bash
cd dsh-secret-guard-workspace
pnpm install
pnpm --filter dsh-secret-guard test
pnpm --filter dsh-secret-guard typecheck
pnpm --filter dsh-secret-guard build
pnpm --filter dsh-secret-guard pack --pack-destination dist
```

## 安装

把 `<profile>` 换成实际使用的 DSH Profile，把包路径换成 `pnpm pack` 生成的文件：

```bash
dsh plugin --profile <profile> add /absolute/path/dsh-secret-guard-0.3.7.tgz
```

没有全局 `dsh` 命令时：

```bash
pnpm dlx @deepseek-ai/dsh@0.3.0-rc.4 plugin --profile <profile> add /absolute/path/dsh-secret-guard-0.3.7.tgz
```

安装后重启对应 DSH 应用。

## 安全边界

- 保护的是**手动选择的文本**，不是通用密码识别器；未保护的内容不会被猜测或扫描。
- 图片、文件和其他非文本附件不会扫描，敏感内容不要放在未保护的附件中。
- 默认显示的是实际保存在会话中的占位符。恢复明文只用于本地展示，不应复制回后续提示词。
- 本插件不向模型提供秘密读取工具。其他**本地 Host 工具**若确需使用秘密，应在工具内部解析占位符，不能把恢复结果加入工具输出或模型消息。
- 模型可能改写或拆散占位符；无法匹配的内容保持原样，插件不会猜测恢复。

## 验证

已在 DeepSeek Harness Desktop `0.3.0-rc.4` 实测：选区保护、会话作用域、发送后占位符显示、用户消息显示/隐藏、助手消息显示/隐藏。

```bash
pnpm --filter dsh-secret-guard test
pnpm --filter dsh-secret-guard typecheck
pnpm --filter dsh-secret-guard build
node packages/secret-guard/scripts/smoke-built.mjs
```
