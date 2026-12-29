-- Nuevas fuentes: PortalTickets (portaldisc.com), Corporación de la Cultura y
-- las Artes de Rancagua (rancaguacultura.cl) e Instituto Francés de Chile
-- (institutofrances.cl). El listado se lee una vez por semana (168 horas).
-- Si ya existen (creadas con npm run db:seed), no se tocan.
INSERT INTO "fuentes" ("id", "nombre", "url_listado", "activa", "horas_entre_listados") VALUES
  ('portaltickets', 'PortalTickets', 'https://www.portaldisc.com/lista_eventos', true, 168),
  ('rancagua', 'Cultura Rancagua', 'https://rancaguacultura.cl/wp-sitemap-posts-tribe_events-1.xml', true, 168),
  ('institutofrances', 'Instituto Francés', 'https://www.institutofrances.cl/actividades/eventos/', true, 168)
ON CONFLICT ("id") DO NOTHING;
