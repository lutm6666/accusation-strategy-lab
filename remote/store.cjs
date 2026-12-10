'use strict';
const CAP=120;
const schema='CREATE TABLE IF NOT EXISTS duel_rooms (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, expires_ms INTEGER NOT NULL, body TEXT NOT NULL)';
function memory(){
 const rooms=new Map();
 return {
  async create(id,row,ts){for(const [key,value] of rooms)if(value.expiresAt<=ts)rooms.delete(key);
   if(rooms.has(id)||rooms.size>=CAP)return false;rooms.set(id,structuredClone(row));return true;},
  async get(id){return structuredClone(rooms.get(id));},
  async replace(id,old,row,ts){const v=rooms.get(id);
   if(!v||v.expiresAt<=ts||v.revision!==old)return false;rooms.set(id,structuredClone(row));return true;}
 };
}
function d1(db){return {
 async create(id,row,ts){
  const batch=await db.batch([
   db.prepare('DELETE FROM duel_rooms WHERE expires_ms <= ?').bind(ts),
   db.prepare('INSERT INTO duel_rooms (id,revision,expires_ms,body) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM duel_rooms)< ? ON CONFLICT DO NOTHING')
   .bind(id,row.revision,row.expiresAt,JSON.stringify(row),CAP)
  ]);return batch[1].meta.changes===1;
 },
 async get(id){const r=await db.prepare('SELECT body FROM duel_rooms WHERE id=?').bind(id).first();return r?JSON.parse(r.body):undefined;},
 async replace(id,old,row,ts){
  const r=await db.prepare('UPDATE duel_rooms SET revision=?,body=? WHERE id=? AND revision=? AND expires_ms>?')
   .bind(row.revision,JSON.stringify(row),id,old,ts).run();return r.meta.changes===1;
 }
};}
module.exports={memory,d1,schema};
