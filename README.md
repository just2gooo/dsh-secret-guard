# DSH Secret Guard

[English](README.en.md)

DSH Secret Guard 是一个用于 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的 Host + Client 插件，让你可以手动选择敏感文本，在内容发送给模型供应商之前替换为安全的占位符。

## 使用示例

![选区脱敏、选择作用域、发送占位符并查看活动对比的操作示例](docs/assets/secret-guard-demo.gif)

> 演示使用虚拟密码，依次展示选区脱敏、作用域选择、消息发送、规则管理和原文对比。

## 为什么需要它

自动秘密检测可能遗漏自定义格式，也可能误伤普通文本。Secret Guard 把选择权交给用户：由你决定哪段内容需要保护、规则在哪几个会话中生效，并可以直接检查模型实际收到的文本。

## 功能

- **选区脱敏**：在输入框选中内容后，选择「仅本会话」或「全局」。
- **持续识别**：规则创建后，后续轮次直接输入相同明文也会自动替换，无需重复手动脱敏。
- **本机钥匙串**：秘密原文保存在操作系统钥匙串中，支持会话级和全局规则。
- **短占位符**：使用 `⟦S_xxxxxxxx⟧` 格式的唯一短 token，并兼容旧版占位符。
- **本地原文预览**：点击引用 chip 可显示或隐藏原文，恢复的明文不会重新进入模型历史。
- **未发送自动清理**：删除尚未发送的占位符时自动删除对应规则；发送成功后保留规则。
- **表格化管理**：集中查看原文、占位符、作用域、创建时间、保护次数和操作，支持单条或一键显示全部原文。
- **会话快速跳转**：会话级规则显示会话名称，点击即可打开对应会话。
- **活动记录与对比**：参考 magpie，仅保留实际发送给模型的脱敏片段，高亮占位符，并可展开「你看到的文本 / 模型收到的文本」对比。
- **有界存储**：活动记录只保存模型可见的脱敏文本，不包含秘密原文，最多保留 200 条。

## 环境要求

- DeepSeek Harness `>=0.3.0-rc.4 <0.4.0`
- Node.js `>=22`
- pnpm `10.12.1`
- macOS、Windows 或 Linux，系统钥匙串由 `@napi-rs/keyring` 提供

## 安装

下载打包后的插件，然后安装到目标 DSH Profile：

```bash
pnpm dlx @deepseek-ai/dsh@0.3.0-rc.4 plugin --profile <profile> add /absolute/path/dsh-secret-guard-<version>.tgz
```

安装后重启 DeepSeek Harness。Electron 使用的 `desktop` Profile 建议通过桌面应用自身的插件流程安装。

## 使用

1. 在输入框中选中需要保护的文本，点击「脱敏」。
2. 选择「仅本会话」或「全局」。
3. 正常发送消息。模型只会收到占位符；后续直接输入相同明文也会自动识别。
4. 打开左侧「脱敏管理」，查看规则、显示原文、展开活动对比或跳转到对应会话。

## 安全模型

秘密原文只写入操作系统钥匙串。规则元数据与活动文件只包含占位符、作用域、时间戳和模型可见的脱敏片段。显示原文与活动对比只在本机 UI 中临时重建，不会把明文写回模型历史。

信任边界与当前限制请参阅 [SECURITY.md](SECURITY.md)。

## 开发

```bash
pnpm install
pnpm check
pnpm test:coverage
pnpm build
```

插件源码位于 [`packages/secret-guard`](packages/secret-guard)。更多说明请参阅 [CONTRIBUTING.md](CONTRIBUTING.md) 和[插件中文指南](packages/secret-guard/README.md)。

## 许可证

本项目采用 source-available 的 [MITNC-1.0](LICENSE)，许可证说明请参阅 [the-shop/mitnc](https://github.com/the-shop/mitnc)。
