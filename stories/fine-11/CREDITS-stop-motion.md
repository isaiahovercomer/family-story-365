# 定格動畫署名

- 故事：〈神在裏面說話〉（fine-11，第 71 天）
- 動畫引擎與方法：lemo-animi by Lemomo（CC BY-NC）
- 旁白：既有台灣國語旁白（audio/vo_full.wav，未重錄），外掛軟字幕（.srt／.zh-TW.vtt／.zh-Hans.vtt／.en.vtt）依 cues.json 字幕原文製作（已統一為台灣福音書房用字）
- 背景與道具素材：bg_raw 原圖保留不動，8 張經紅線清理輸出至 bg_clean（film/tools/bgclean.py，修補位置記錄於 film/src/bgclean_spec.json）。bg_01／02／05／07 格狀十字窗玻璃抹平、書頁文字柔化；bg_02 牆鐘柔化；bg_03、bg_08 扇形十字拱窗整個改為素牆；bg_04 窗台上的小十字架與鍋上小人偶移除、十字窗櫺移除；bg_06 兩座教堂尖塔（含頂端發光）與遠方教堂移除、招牌文字與窗格柔化。合成使用 bg_06 街道（兩次）、bg_03 書房角落（兩次）、bg_07 臥室（兩次）、bg_08 明亮房間（兩次），以及 bg_01 書與茶、bg_02 燈下的書、bg_04 忙碌的廚房、bg_05 雜亂的書桌無人物插入鏡頭
- 角色精靈表：宣信（深藍西裝）、朋友（棕色西裝），沿用 diligent-11／strict-08 精靈
- 配樂與擬音：原創合成（輕柔配樂、環境聲、擬音）
- 分鏡、合成與混音：依 lemo-animi 流程完成（film/storyboard.json 驅動），輸出無字幕乾淨母片
- 規格：1920×1080、24 fps、54.708 秒、H.264 High / AAC LC 48 kHz 立體聲、-14.0 LUFS（True Peak -1.7 dBFS）
- 狀態：本機預覽，尚未上線
