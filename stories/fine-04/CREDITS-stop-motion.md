# 定格動畫署名

- 故事：〈細繩子與大木頭〉（fine-04，第 64 天）
- 動畫引擎與方法：lemo-animi by Lemomo（CC BY-NC）
- 旁白：既有台灣國語旁白（audio/vo_full.wav，未重錄），外掛軟字幕（.srt／.zh-TW.vtt／.zh-Hans.vtt／.en.vtt）依 cues.json 字幕原文製作
- 背景與道具素材：bg_raw 原圖保留不動，8 張經紅線清理輸出至 bg_clean（film/tools/bgclean.py，修補位置記錄於 film/src/bgclean_spec.json）。bg_01 移除左右崖頂尖塔／塔樓剪影與遠方小柱；「耶穌就像那條繩子……從天上來的」段落只用繩索與河面天空空景，無任何人像、光環或天降光束。合成使用 bg_01 瀑布上游（兩次，無人物）、bg_02 翻覆小船、bg_04 漂流大木頭（兩次）、bg_05 拉緊的細繩（兩次）、bg_08 河邊繩結／天空（兩次）、bg_06 下游急流（以上皆無人物插入鏡頭）、bg_03 岩岸（兩次）、bg_07 安全岸邊（兩次）
- 角色精靈表：岸上救人者（既有 rs／rw）；抓繩者改用 fine-06 工人精靈（ra／rb，取代原本長袍鬍鬚造型以避免誤讀）；原「抱木頭者」長袍精靈未使用
- 配樂與擬音：原創合成（輕柔配樂、環境聲、擬音）
- 分鏡、合成與混音：依 lemo-animi 流程完成（film/storyboard.json 驅動），輸出無字幕乾淨母片
- 規格：1920×1080、24 fps、51.625 秒、H.264 High / AAC LC 48 kHz 立體聲、-14.0 LUFS（True Peak -1.8 dBFS）
- 狀態：本機預覽，尚未上線
