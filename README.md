# 星光圣诞树

打开 [原版圣诞树](https://zyhssjj.github.io/Merry-Chrismas/) 会播放固定的「陈淑仪」版本。打开 [自定义名字版](https://zyhssjj.github.io/Merry-Chrismas/create/) 可以输入 2～4 个汉字，结尾星尘会写出输入的名字。自定义版片尾可重播、换名字和分享专属链接。

自定义名字的分享链接格式如下。姓名作为网址参数保存，打开链接后仍需点击播放以启用音乐。

`https://zyhssjj.github.io/Merry-Chrismas/create/?name=小星星`

画面约 30 秒。第 21.678 秒，圣诞树点亮，天空转为粉色雪景。音乐在画面完成后继续轻声播放几秒，再逐渐淡出。手机和电脑均可访问。

## 部署

本仓库根目录是固定版，`create` 目录是自定义版，两者共用 `assets` 中的背景和配乐。在 [GitHub Pages 设置](https://github.com/zyhssjj/Merry-Chrismas/settings/pages) 中将 Source 设为 Deploy from a branch，Branch 选择 `main`，目录选择 `/ (root)`，然后保存。向 main 推送更新后可以在 [Actions](https://github.com/zyhssjj/Merry-Chrismas/actions) 查看部署状态。

本地预览时，在仓库根目录运行 `python -m http.server 8080 --bind 127.0.0.1`，分别访问 `http://127.0.0.1:8080/` 和 `http://127.0.0.1:8080/create/`。

配乐来自原项目提供的音频片段。公开传播或在其他平台发布前，请确认音乐使用授权。
