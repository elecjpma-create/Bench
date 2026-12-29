;;; cadpyard.lsp  把 Cadpyard 電腦版按 Ctrl+C 複製的東西，貼到 AutoCAD 原坐標
;;; 用法：APPLOAD 載入這個檔（可加到啟動組），之後打 CPV
(vl-load-com)

;; 讀系統剪貼簿的文字
(defun cpv:clip ( / h s)
  (setq h (vl-catch-all-apply 'vlax-create-object (list "htmlfile")))
  (if (and h (not (vl-catch-all-error-p h)))
    (progn
      (setq s (vl-catch-all-apply
                '(lambda () (vlax-invoke (vlax-get (vlax-get h 'ParentWindow) 'ClipBoardData) 'GetData "Text"))
                nil))
      (vlax-release-object h)
      (if (and s (not (vl-catch-all-error-p s)) (= (type s) 'STR)) s))))

;; 執行一段，壞掉的跳過，不會整個停住
(defun cpv:run (str / r)
  (setq r (vl-catch-all-apply '(lambda () (eval (read str))) nil))
  (if (vl-catch-all-error-p r) (setq cpv:bad (1+ cpv:bad))))

(defun c:CPV ( / s p q n line buf old)
  (setq s (cpv:clip) cpv:bad 0)
  (if (or (null s) (null (vl-string-search "CADPYARD" (substr s 1 400))))
    (princ "\n剪貼簿裡沒有 Cadpyard 複製的東西。先在 Cadpyard 選東西，按 Ctrl+C。")
    (progn
      (setq old (getvar "CMDECHO")) (setvar "CMDECHO" 0)
      (setq p 0 n (strlen s) buf "")
      (while (< p n)
        (setq q (vl-string-search "\n" s p))
        (if (null q) (setq q n))
        (setq line (vl-string-right-trim "\r" (substr s (1+ p) (- q p))) p (1+ q))
        (cond
          ((= line "") nil)
          ((= (substr line 1 1) " ") (setq buf (strcat buf line)))
          (T (if (/= buf "") (cpv:run buf)) (setq buf line))))
      (if (/= buf "") (cpv:run buf))
      (setvar "CMDECHO" old)
      (if (> cpv:bad 0) (princ (strcat "\n有 " (itoa cpv:bad) " 段讀不懂，沒有貼上。")))))
  (princ))

(princ "\ncadpyard.lsp 載入了，打 CPV 貼上 Cadpyard 複製的東西。")
(princ)
