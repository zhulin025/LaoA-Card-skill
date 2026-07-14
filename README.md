# LaoA-Card skill

LaoA-Card skill 可以把一张普通卡图制作成具有连续浮雕、动态光照、局部镭射和薄卡边的交互式 3D 卡片网页。

它不依赖“把人物抠出来再叠到图片上”的方式。人物、背景、边框和装饰仍属于同一张完整卡面，立体感来自高度、法线、粗糙度和镭射遮罩共同驱动的材质渲染。

## 技术方案

每一面卡图都会生成五类纹理：

- **Albedo**：保留原始颜色和构图。
- **Height**：描述人物、边框和纹理的连续高度。
- **Normal**：让光线能够读出衣褶、轮廓和纸张细节。
- **Roughness**：区分纸张、油墨、金属和光滑区域的反光强度。
- **Foil Mask**：限制镭射只出现在适合的装饰与高光区域。

网页端使用 Three.js 完成渲染：

- POM 视差遮蔽制造卡面内部的空间层次；
- 小幅顶点位移表现整体浮雕；
- 动态点光源根据鼠标位置扫过卡面；
- 法线和粗糙度控制局部高光；
- 镭射遮罩控制全息色彩范围；
- 前后卡面与圆角卡边组成一张薄实体卡片。

## 安装

macOS / Linux：

```bash
git clone https://github.com/zhulin025/LaoA-Card-skill "${CODEX_HOME:-$HOME/.codex}/skills/laoa-card"
```

Windows PowerShell：

```powershell
git clone https://github.com/zhulin025/LaoA-Card-skill "$env:USERPROFILE\.codex\skills\laoa-card"
```

重启 Codex 或开启新任务，让 Codex 重新发现 skill。

## 使用方式

附上正面卡图以及可选的背面卡图，然后发送：

```text
使用 $laoa-card 把这两张图片制作成连续浮雕 PBR 镭射卡片网页。
```

默认只生成本地项目和预览，不会自动发布或部署。

## 自动工作流

1. 无损保存用户提供的正反面图片。
2. 生成完整、像素对齐的 PBR 材质图。
3. 检查高度方向、法线、粗糙度和镭射范围。
4. 接入 Three.js 连续浮雕渲染器。
5. 完成拖拽翻面、光照跟随和响应式适配。
6. 运行素材校验、代码检查和生产构建。

## 环境要求

- Node.js 20 或更高版本
- Python 3.10 或更高版本
- Python 包：`Pillow`、`numpy`

## 仓库结构

```text
laoa-card/
├── SKILL.md
├── README.md
├── agents/openai.yaml
├── scripts/
├── references/
└── assets/starter/
```

## License

MIT
