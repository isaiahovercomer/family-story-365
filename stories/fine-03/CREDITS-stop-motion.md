# 定格動畫署名

- 故事：〈顯微鏡下的野花〉（fine-03，第 63 天）
- 動畫引擎與方法：lemo-animi by Lemomo（CC BY-NC）
- 旁白：既有台灣國語旁白（audio/vo_full.wav，未重錄），外掛軟字幕（.srt／.zh-TW.vtt／.zh-Hans.vtt／.en.vtt）依 cues.json 字幕原文製作
- 背景與道具素材：bg_raw 原圖保留不動，8 張經紅線清理輸出至 bg_clean（film/tools/bgclean.py，修補位置記錄於 film/src/bgclean_spec.json）。bg_08 移除山坡上兩塊墓碑狀石碑，斜射天光柔化（避免天降光束）；其餘 7 張複查無紅線元素。合成使用 bg_01 山路（四次）、bg_05 花海草地（三次）、bg_02 路旁野花、bg_03 顯微鏡（兩次）、bg_04 花瓣特寫（兩次）、bg_07 踐踏小徑、bg_06 羊群、bg_08 向陽草坡（以上皆無人物插入鏡頭）
- 角色精靈表：植物學家、老牧人精靈（老牧人精靈腳下白色底盤已於工作副本去除）
- 配樂與擬音：原創合成（輕柔配樂、環境聲、擬音）
- 分鏡、合成與混音：依 lemo-animi 流程完成（film/storyboard.json 驅動），輸出無字幕乾淨母片
- 規格：1920×1080、24 fps、48.542 秒、H.264 High / AAC LC 48 kHz 立體聲、-13.9 LUFS（True Peak -1.8 dBFS）
- 狀態：本機預覽，尚未上線
