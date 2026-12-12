INSERT INTO productos (nombre, descripcion, emoji, precio, stock)
SELECT * FROM (VALUES
  ('Mantenimiento de laptop', 'Limpieza interna, cambio de pasta térmica y revisión general', '🧰', 25.00, 50),
  ('Formateo + Office',       'Windows, drivers, Office y antivirus', '💿', 20.00, 50),
  ('Mouse Logitech G203',     'Mouse gamer RGB 8000 DPI', '🖱️', 29.90, 10),
  ('SSD Kingston 1 TB',       'NVMe PCIe 4.0, hasta 6000 MB/s', '💾', 79.99, 5),
  ('Audífonos H390',          'USB con micrófono', '🎧', 35.00, 3)
) AS v
WHERE NOT EXISTS (SELECT 1 FROM productos);
