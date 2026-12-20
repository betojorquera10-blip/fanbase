-- Nueva fuente: TicketHoy (scl.tickethoy.com), que vende La Batuta y otros
-- locales chicos. El listado se lee una vez por semana (168 horas). Si ya
-- existe (creada con npm run db:seed), no se toca.
INSERT INTO "fuentes" ("id", "nombre", "url_listado", "activa", "horas_entre_listados")
VALUES ('tickethoy', 'TicketHoy', 'https://scl.tickethoy.com/search-home?categoria=&lugar=&dia=', true, 168)
ON CONFLICT ("id") DO NOTHING;
