import sharp from "sharp";
import { type NextRequest } from "next/server";
import { tx, ok, Problem, lockWorkspace } from "../../../lib/db";
import { owner, ownerCookie } from "../../../lib/account";
import { read, sameSite, json, failure } from "../../../lib/http";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    sameSite(req);
    const id = await tx((d) => owner(d, req.cookies.get(ownerCookie)?.value));
    ok(id, "Для загрузки фото войдите в аккаунт", 401);
    await tx((d) => d.throttle("portrait:" + id, 25));
    ok(
      ["image/jpeg", "image/png", "image/webp"].includes(
        req.headers.get("content-type") || "",
      ),
      "Выберите JPEG, PNG или WebP",
      400,
    );
    const bytes = await read(req, 6 * 1024 * 1024);
    const jpeg = bytes.subarray(0, 3).toString("hex") === "ffd8ff";
    const png = bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
    const webp =
      bytes.subarray(0, 4).toString() === "RIFF" &&
      bytes.subarray(8, 12).toString() === "WEBP";
    ok(jpeg || png || webp, "Формат фотографии не поддерживается", 400);
    const pic = await sharp(bytes, { limitInputPixels: 24000000 })
      .rotate()
      .resize(1400, 1400, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer()
      .catch(() => {
        throw new Problem("Файл повреждён или слишком велик", 400);
      });
    ok(pic.length <= 1500000, "Попробуйте фото меньшего размера", 413);
    return json(
      await tx(async (d) => {
        await lockWorkspace(d, id);
        ok(
          (
            await d.one("select count(*) n from portraits where teacher=$1", [
              id,
            ])
          ).n < 100,
          "Достигнут лимит в 100 фотографий",
          409,
        );
        const row = await d.one(
          "insert into portraits(teacher,data) values($1,$2) returning id",
          [id, pic],
        );
        return { image: "pic:" + row.id };
      }),
    );
  } catch (e) {
    return failure(e);
  }
}
