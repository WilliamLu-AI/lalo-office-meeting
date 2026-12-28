# Lalo Office Meeting · 大肥鱼

在你和编程 Agent 聊到一半时，叫大肥鱼开个会。她会根据**刚才的交流和你现在关心的问题**，讲清为什么改方案、改到了哪里、有哪些证据，以及哪些结论还需要验证。

> 用 lalo-office-meeting 开个会。刚才为什么放弃第一个方案？只讲影响上线的风险，两分钟以内。

![大肥鱼在会议室讲解订单导出重试，投屏上分别列出批次号、复用结果和待验证的并发问题](preview.jpg)

这是从 [Lalo Office](https://github.com/WilliamLu-AI/lalo-office) 拆出的独立 [Agent Skill](https://agentskills.io/specification)。默认主讲人是 Office 里的 DeepSeek 形象“大肥鱼”。当前编程 Agent 负责备稿，离线播放无需安装 Lalo 或另配密钥。桌面版还可以选用千问实时语音，在讲解时直接插话。

## 边写代码，边听讲解

![大肥鱼站在悬浮画板旁，字幕与播放控制位于下方](floating.png)

| 视图 | 适合什么时候用 | 怎么切换 |
| --- | --- | --- |
| 会议室 | 集中听完整汇报 | 打开生成的 HTML，点 **开始讲解** |
| 浏览器画中画 | 切到编辑器时继续听 | 在支持文档画中画的浏览器里点 **悬浮讲解**，保留原标签页 |
| 桌面悬浮 | 让人物和画板直接浮在其他应用上方 | 安装下方可选运行时，再说“用 lalo-office-meeting 在桌面悬浮讲解刚才的讨论” |
| 全双工对话 | 边听边提问，随时打断回答 | 桌面版点 **对话 → 开始语音对话**，允许使用麦克风 |
| 陪伴 | 暂时让出画板占用的空间 | 在悬浮视图点 **收起画板**，需要时点 **展开画板** |

讲解中切换视图，当前页、讲解位置、播放状态和语速都会保留。点击 **会议室** 可回到完整场景。浏览器允许时可拖动或缩放画中画窗口，关闭小窗会回到原页面。浏览器不允许画中画时，画板留在页面内。

没在讲解时，点 **收起画板**，大肥鱼就会变成 Q 版，坐下来左右偷瞄，悄悄吃一个包子。画板展开时，她会等 8 秒再坐下。点 **▶** 就能让她起身继续讲解。系统开启「减少动态效果」时，她会静静坐着捧包子。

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

## 可选安装桌面悬浮

浏览器版可跳过这一步。桌面模式需要在本机使用 Node.js 22.12 及以上版本和 npm 完成一次下载。请在下载的仓库目录中运行。

```sh
node scripts/desktop/setup.mjs
node scripts/meeting.mjs --demo --desktop
```

想直接看她坐下偷吃，可以运行 `node scripts/meeting.mjs --demo --desktop --pet`。给自己的讲解加上 `--pet` 也会从收起画板的状态开始。

运行时保存在 `~/.cache/lalo-office-meeting/`，同一用户的各个 Skill 安装目录共用一份。启动后，拖动人物或画板标题即可移动窗口，点 **− / ＋** 调整大小，点 **×** 退出。画板和人物保持置顶，透明空白处允许鼠标操作下面的应用。悬浮窗不读取屏幕，不会自动标注 IDE 里的代码。若运行时未安装，`--desktop` 会打开浏览器版并提示原因。

Windows 已验证桌面悬浮和透明区穿透，Chrome 已验证本地 HTML 画中画。macOS、Linux 和其他浏览器尚未实机验证，置顶、穿透和窗口位置可能受系统窗口管理器限制。

旧版 HTML 可以重新生成。将下面的文件名换成原会议文件的路径。该命令只提取投屏数据，在新文件中从头开始，不执行旧页面脚本。

```sh
node scripts/meeting.mjs --from "previous-meeting.html" --desktop
```

## 和大肥鱼实时对话

先按上面的步骤打开桌面版。只需一把有[千问实时语音](https://help.aliyun.com/zh/model-studio/qwen-audio-realtime-user-guides)权限的阿里云百炼 API Key。麦克风和云端连接默认关闭。

1. 点 **对话**，或点陪伴模式里的声波按钮。在窗口内临时输入密钥即可试用，结束连接后需要重新输入。请勿把密钥发给编程 Agent。
2. 点 **开始语音对话**。看到绿色的 **麦克风开** 就可以说话。点 **开始讲解**，讲到一半直接说“等一下，为什么选这个方案？”她会暂停讲解，结合当前讲稿回答。回答时也可以继续插话。
3. 说“继续讲解”或点 **继续讲解**。点 **打断** 停止当前回答。点 **麦克风开** 释放麦克风，还可以打字追问。选择 **只用文字提问** 可在不开麦的情况下听语音回答。
4. 点 **结束对话** 或关闭窗口，停止采音、清空待播语音并断开连接。收起画板和切换到会议室会保持通话，陪伴模式下点红色声波按钮即可挂断。

常用时，可以在用户环境变量里设置 `DASHSCOPE_API_KEY`，然后重启编程工具和桌面窗口。Windows 可以搜索「编辑账户的环境变量」，在用户变量中点「新建」。Skill 只读取启动进程继承的环境，不扫描项目里的密钥文件。

| 可选变量 | 用途 |
| --- | --- |
| `QWEN_AUDIO_REALTIME_API_KEY` | 专用密钥，优先于 `DASHSCOPE_API_KEY`。连接时手动输入的密钥优先级最高 |
| `QWEN_AUDIO_REALTIME_REGION` | 默认北京 `cn-beijing`，新加坡使用 `ap-southeast-1`。密钥与地域须匹配 |
| `QWEN_AUDIO_REALTIME_MODEL` | 默认 `qwen-audio-3.1-realtime-plus`，也可使用 `qwen-audio-3.1-realtime-flash` |
| `QWEN_AUDIO_REALTIME_VOICE` | 默认 `longanqian_v3.1`，可改为模型支持的音色 |

实时语音通过 WebSocket 使用服务端 `smart_turn_v2` 判断插话。桌面端请求回声消除、降噪和自动增益，效果取决于系统和设备。外放时若频繁误打断，可先试耳机。连接失败请检查密钥、地域、模型权限、余额和网络。断线后可手动重连，原讲解位置保留，实时对话历史不会恢复。

**数据和费用**　连接时，桌面端向百炼发送会议标题、页面标题、讲稿和当前讲解位置。上下文最多约 1.4 万字符，优先保留当前步骤。打字的内容和开麦期间的声音也会发给百炼，播放时仍在收音，服务可能按用量收费。大肥鱼无法直接查看项目文件或原始对话。实时录音、问答和密钥不会写入会议 HTML。直接用浏览器打开 HTML 只能离线播放。

## 怎么听

- **当前对话**直接用可见的上下文。你可以指定只讲最近几轮、只看失败原因，或让她按产品经理能听懂的方式讲。无需先写文档。
- **会议室**是一个独立 HTML 文件。打开后点 **开始讲解**。点击屏幕上的要点可以跳到对应讲稿。左右箭头翻页，**下一步** 只推进一个讲解点。可调语速、切换字幕、走近看图、查看依据。页面按每段实际播放结束的时间推进。
- 浏览器的 **追问** 和桌面版的 **问答** 会暂停讲解。可以展开备好的问答。需要查代码或执行操作时，点 **复制问题和上下文**，粘贴回编程工具。Agent 答完后回到页面点 **继续讲解**。
- **换窗口或换工具**时，新会话能看到多少历史取决于宿主。可指定项目和之前的对话，或者带上上一份会议 HTML 继续讲。后者保留当时的讲稿和依据。要听最新进展，请在原工作会话里再次调用。
- **远程终端**会收到聊天讲解。若宿主能执行 Node.js，可以把生成的 HTML 下载到本机再打开。远端路径能否直接下载取决于宿主。

想先看一场虚构的会议，可在下载目录运行以下命令。示例只演示订单导出重试，不读取你的聊天。

```sh
node scripts/meeting.mjs --demo --open
```

## 语音和数据

Windows 有对应语言的系统语音时，生成器会把朗读音频嵌入 HTML。其他系统或指定 `--browser-only` 时，页面尝试使用浏览器标记为本地的语音。没有可用语音可手动看字幕。浏览器语音在暂停后从当前讲解点重播。界面为中文，讲稿按你使用的语言撰写。

备稿由当前编程工具按自身权限和计费方式处理。普通播放不连接云端语音服务。默认文件在运行机器的系统临时目录，路径随生成结果返回。**文件里有讲稿、依据、预设问答，可能还有音频**。请按项目资料保管，用完可直接删除。不要把含私密内容的会议提交到仓库。

只有在需要回顾指定项目的旧会话时，才考虑使用[只读历史助手](references/context.md)。它支持部分 Codex、Claude Code 和 Pi 本机 JSONL 格式。所选对话节选会进入当前 Agent 的上下文，自动脱敏可能不完整。DSH 和 Antigravity 请使用原会话、宿主可见的历史或所提供的导出。全局安装不会自动打通各工具的私有历史。

## 更新与移除

更新前，先把个人目录里已有的 `lalo-office-meeting` 文件夹移出技能目录作为备份，再在下载目录运行 `git pull --ff-only` 和 `node scripts/install.mjs`。卸载时只移除上表中自己安装的 `lalo-office-meeting` 子目录即可。如果还要移除桌面运行时，先关闭悬浮窗，再删除 `~/.cache/lalo-office-meeting/`。

[入口说明](SKILL.md) · [投屏格式](references/room.md) · [示例数据](assets/example.json) · [Apache-2.0](LICENSE) · [版权说明](NOTICE)
