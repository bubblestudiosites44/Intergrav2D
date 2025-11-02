import { WebsimSocket } from "@websim/websim-socket";

const room = new WebsimSocket();

export async function uploadPresetToWorkshop(title, params) {
  const rec = await room.collection("preset").upsert({
    // id auto, user handled by server
    title,
    params, // jsonb
  });
  return rec;
}

export async function listWorkshopPresets(limit = 100) {
  const q = `
    select p.id, p.title, p.params, p.created_at, u.username
    from public.preset p
    join public.user u on (u.id = p.user_id)
    order by p.created_at desc
    limit $1
  `;
  const rows = await room.query(q, [limit]);
  return Array.isArray(rows) ? rows : [];
}