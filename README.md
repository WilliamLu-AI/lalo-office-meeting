# Lalo Office Meeting · 大肥鱼

在你和编程 Agent 聊到一半时，叫大肥鱼开个会。她会根据**刚才的交流和你现在关心的问题**，讲清为什么改方案、改到了哪里、有哪些证据，以及哪些结论还需要验证。

> 用 lalo-office-meeting 开个会。刚才为什么放弃第一个方案？只讲影响上线的风险，两分钟以内。

![大肥鱼在会议室讲解订单导出重试，投屏上分别列出批次号、复用结果和待验证的并发问题](preview.jpg)

这是从 [Lalo Office](https://github.com/WilliamLu-AI/lalo-office) 拆出的独立 [Agent Skill](https://agentskills.io/specification)。默认主讲人是 Office 里的 DeepSeek 形象“大肥鱼”。**备稿和回答问题的是你正在使用的编程 Agent**，无需安装 Lalo、启动服务器、切换模型或另配 DeepSeek 密钥。

## 安装一次，各项目可用

有 Git 和 Node.js 18.3 及以上版本时，在任意可写目录运行以下命令。无需安装 npm 依赖。

```sh
git clone https://github.com/WilliamLu-AI/lalo-office-meeting.git
cd lalo-office-meeting
node scripts/install.mjs
```

安装器只复制运行所需的文件到两个用户级目录。它不更改项目和宿主配置，遇到不同内容的同名文件会停止。装好后可以移走下载目录。只装共享目录用 `node scripts/install.mjs --target shared`，只装 Claude Code 用 `node scripts/install.mjs --target claude`。

安装后重新加载 Skill 列表，或重启工具并回到原会话。把下面的调用放在问题前面，也可以直接说“请用 lalo-office-meeting 给我讲讲刚才的讨论”。

| 编程工具 | 默认个人目录 | 调用示例 |
| --- | --- | --- |
| [Claude Code](https://code.claude.com/docs/en/skills)（CC） | `~/.claude/skills/` | `/lalo-office-meeting 现在卡在哪里？` |
| [Codex](https://developers.openai.com/codex/skills/) | `~/.agents/skills/` | `$lalo-office-meeting 给我讲讲这次修复` |
| [Antigravity](https://antigravity.google/docs/skills/)（反重力） | `~/.agents/skills/` | `/lalo-office-meeting 讲一下刚才的取舍` |
| [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH） | `~/.agents/skills/` | `请用 lalo-office-meeting 复盘刚才的排查` |
| [Pi](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/skills.md) | `~/.agents/skills/` | `/skill:lalo-office-meeting 和原计划比差了哪些？` |

如果自定义了工具目录，或使用旧版工具，把整个仓库下载到该工具实际扫描的技能目录下，文件夹改名为 `lalo-office-meeting`，确保入口是 `lalo-office-meeting/SKILL.md`。只需要聊天讲解时，也可以这样手动安装，不需要 Node.js。

## 怎么听

- **当前对话**直接用可见的上下文。你可以指定只讲最近几轮、只看失败原因，或让她按产品经理能听懂的方式讲。无需先写文档。
- **会议室**是一个独立 HTML 文件。打开后点 **开始讲解**。点击屏幕上的要点可以跳到对应讲稿。左右箭头翻页，**下一步** 只推进一个讲解点。可调语速、切换字幕、走近看图、查看依据。页面按每段实际播放结束的时间推进。
- **追问**会暂停讲解。可以展开备好的问答，也可以输入问题，点 **复制问题和上下文**，粘贴回原对话。Agent 答完后回到页面点 **继续讲解**。页面本身没有连接模型或麦克风。
- **换窗口或换工具**时，新会话能看到多少历史取决于宿主。可指定项目和之前的对话，或者带上上一份会议 HTML 继续讲。后者保留当时的讲稿和依据。要听最新进展，请在原工作会话里再次调用。
- **远程终端**会收到聊天讲解。若宿主能执行 Node.js，可以把生成的 HTML 下载到本机再打开。远端路径能否直接下载取决于宿主。

想先看一场虚构的会议，可在下载目录运行以下命令。示例只演示订单导出重试，不读取你的聊天。

```sh
node scripts/meeting.mjs --demo --open
```

## 语音和数据

Windows 有对应语言的系统语音时，生成器会把朗读音频嵌入 HTML。其他系统或指定 `--browser-only` 时，页面尝试使用浏览器标记为本地的语音。没有可用语音可手动看字幕。浏览器语音在暂停后从当前讲解点重播。界面为中文，讲稿按你使用的语言撰写。

内容由当前编程工具按自身权限和计费方式处理。会议页面不向外部服务发送资料。默认文件在运行机器的系统临时目录，路径随生成结果返回。**文件里有讲稿、依据、预设问答，可能还有音频**。请按项目资料保管，用完可直接删除。不要把含私密内容的会议提交到仓库。

只有在需要回顾指定项目的旧会话时，才考虑使用[只读历史助手](references/context.md)。它支持部分 Codex、Claude Code 和 Pi 本机 JSONL 格式。所选对话节选会进入当前 Agent 的上下文，自动脱敏可能不完整。DSH 和 Antigravity 请使用原会话、宿主可见的历史或所提供的导出。全局安装不会自动打通各工具的私有历史。

## 更新与移除

更新前，先把个人目录里已有的 `lalo-office-meeting` 文件夹移出技能目录作为备份，再在下载目录运行 `git pull --ff-only` 和 `node scripts/install.mjs`。卸载时只移除上表中自己安装的 `lalo-office-meeting` 子目录即可。

[入口说明](SKILL.md) · [投屏格式](references/room.md) · [示例数据](assets/example.json) · [Apache-2.0](LICENSE) · [版权说明](NOTICE)
