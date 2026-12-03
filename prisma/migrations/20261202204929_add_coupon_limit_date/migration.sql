-- AlterTable
ALTER TABLE `Cupon`
  ADD COLUMN `fecha_limite` DATE NOT NULL DEFAULT '2099-12-31';

ALTER TABLE `Cupon`
  ALTER COLUMN `fecha_limite` DROP DEFAULT;
