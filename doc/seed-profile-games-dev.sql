-- Test data for the "Parties récentes" list of the profile page. fg_dev ONLY. NEVER fg_prod.
--
-- How to run it, and how to undo it:
--
--   cd ../fulguro-server
--   ssh -i app/src/main/resources/id_ed25519 root@<ssh.host> 'mysql --database=fg_dev' < ../go-ladder-for-discord-website/doc/seed-profile-games-dev.sql
--
-- fg_dev and fg_prod live on the same server: --database=fg_dev is not optional. See seed-houses-dev.sql for the rest.
--
-- Undo, when you are done:
--
--   DELETE FROM house_points      WHERE gold_id LIKE 'TEST_PG_%';
--   DELETE FROM ogs_games         WHERE gold_id LIKE 'TEST_PG_%';
--   DELETE FROM kgs_games         WHERE gold_id LIKE 'TEST_PG_%';
--   DELETE FROM fox_games         WHERE gold_id LIKE 'TEST_PG_%';
--   DELETE FROM ogs_user_info     WHERE discord_id LIKE '90000000000000005%';
--   DELETE FROM kgs_user_info     WHERE discord_id LIKE '90000000000000005%';
--   DELETE FROM fox_user_info     WHERE discord_id LIKE '90000000000000005%';
--   DELETE FROM gold_ratings      WHERE discord_id LIKE '90000000000000005%';
--   DELETE FROM fgc_validity      WHERE discord_id LIKE '90000000000000005%';
--   DELETE FROM house_members     WHERE discord_id LIKE '90000000000000005%';
--   DELETE FROM discord_user_info WHERE discord_id LIKE '90000000000000005%';
--
-- Synthetic players only (9000000000000000xx, invented names), like every seed here: fg_dev is not anonymised.
--
-- ⚠ Unlike the house and league seeds, these players have **linked accounts**, and a local backend polls every linked
-- account on OGS, KGS and FOX. An id that happens to exist on one of them would pull a stranger's games, and their
-- opponents' names, into whatever is captured next. So every platform id here is one the platform cannot hold:
-- negative OGS ids, KGS names with an underscore (KGS allows letters and digits only), FOX ids that are not numbers.
-- The scanners mark them in error and move on.
--
-- 900000000000000051 'Test Sirius' is the profile captured; their member opponent, 'Test Vega', is in NEXUS_ALPHA (id 2)
-- so the house column has a crest to show. Being a member, Vega also gets their own house_points rows from the scanner
-- if the backend runs long enough: they are TEST_PG_ games too, so the first DELETE takes them.
-- One row per case the list has to get right:
--   TEST_PG_1  OGS  vs a member,    19x19 ranked       -> GOLD + FGC, replayable, 11 house points
--   TEST_PG_2  OGS  vs an outsider, 19x19 ranked       -> FGC only, 4 house points
--   TEST_PG_3  KGS  vs an outsider, handicap 2         -> neither, never scored
--   TEST_PG_4  OGS  vs a member,    13x13              -> GOLD only, replayable, 4 house points (7 halved, rounded up)
--   TEST_PG_5  FOX  vs a member,    19x19              -> GOLD only (FOX never counts for the FGC), NOT replayable
--   TEST_PG_6  OGS  vs an outsider, unranked, jigo     -> neither, never scored
--   TEST_PG_7  OGS  vs a member,    unfinished         -> must not appear at all

START TRANSACTION;

INSERT INTO discord_user_info (discord_id, discord_name, discord_avatar, updated, error, left_server_since) VALUES
  ('900000000000000051', 'Test Sirius', 'https://cdn.discordapp.com/embed/avatars/2.png', NOW(), 0, NULL),
  ('900000000000000052', 'Test Vega',   'https://cdn.discordapp.com/embed/avatars/3.png', NOW(), 0, NULL);

INSERT INTO gold_ratings (discord_id, rating, tier_rank, updated, error) VALUES
  ('900000000000000051', 1720, 5, NOW(), 0),
  ('900000000000000052', 1500, 4, NOW(), 0);

INSERT INTO fgc_validity (discord_id, total_games, total_ranked_games, gold_games, gold_ranked_games, updated, error) VALUES
  ('900000000000000051', 0, 0, 0, 0, NOW(), 0),
  ('900000000000000052', 0, 0, 0, 0, NOW(), 0);

INSERT INTO house_members (discord_id, house_id, joined, pending_action, pending_house_id) VALUES
  ('900000000000000052', 2, NOW(), NULL, NULL);

INSERT INTO ogs_user_info (discord_id, ogs_id, ogs_name, ogs_rank, updated, error) VALUES
  ('900000000000000051', -900051, 'TestSiriusOgs', '2k', NOW(), 0),
  ('900000000000000052', -900052, 'TestVegaOgs',   '5k', NOW(), 0);

INSERT INTO kgs_user_info (discord_id, kgs_id, kgs_rank, kgs_rank_date, updated, error) VALUES
  ('900000000000000051', 'test_sir51', '3k', NOW(), NOW(), 0);

INSERT INTO fox_user_info (discord_id, fox_id, fox_name, fox_rank, updated, error) VALUES
  ('900000000000000051', 'TEST_FOX_51', 'TestSiriusFox', '1d', NOW(), 0),
  ('900000000000000052', 'TEST_FOX_52', 'TestVegaFox',   '2k', NOW(), 0);

INSERT INTO ogs_games (gold_id, id, date, black_id, black_name, black_rank, white_id, white_name, white_rank,
                       size, komi, handicap, ranked, long_game, result, sgf) VALUES
  ('TEST_PG_1', -1, NOW() - INTERVAL 1 DAY, -900051, 'TestSiriusOgs', '2k', -900052, 'TestVegaOgs', '5k',
   19, 6.5, 0, 1, 1, 'black', '(;GM[1]SZ[19])'),
  ('TEST_PG_2', -2, NOW() - INTERVAL 2 DAY, -900099, 'InventedOutsider', '3k', -900051, 'TestSiriusOgs', '2k',
   19, 6.5, 0, 1, 0, 'black', '(;GM[1]SZ[19])'),
  ('TEST_PG_4', -4, NOW() - INTERVAL 4 DAY, -900052, 'TestVegaOgs', '5k', -900051, 'TestSiriusOgs', '2k',
   13, 6.5, 0, 1, 0, 'white', '(;GM[1]SZ[13])'),
  ('TEST_PG_6', -6, NOW() - INTERVAL 6 DAY, -900051, 'TestSiriusOgs', '2k', -900098, 'MadeUpRival', '1d',
   19, 6.5, 0, 0, 0, 'jigo', '(;GM[1]SZ[19])'),
  ('TEST_PG_7', -7, NOW() - INTERVAL 1 HOUR, -900051, 'TestSiriusOgs', '2k', -900052, 'TestVegaOgs', '5k',
   19, 6.5, 0, 1, 0, 'unfinished', '(;GM[1]SZ[19])');

INSERT INTO kgs_games (gold_id, date, black_id, black_rank, white_id, white_rank,
                       size, komi, handicap, ranked, long_game, result, sgf) VALUES
  ('TEST_PG_3', NOW() - INTERVAL 3 DAY, 'test_sir51', '3k', 'fake_kgs9', '1k',
   19, 0.5, 2, 1, 0, 'white', '(;GM[1]SZ[19]HA[2])');

INSERT INTO fox_games (gold_id, chess_id, date, black_id, black_name, black_rank, white_id, white_name, white_rank,
                       size, komi, handicap, ranked, long_game, result, sgf) VALUES
  ('TEST_PG_5', 'TEST_PG_5', NOW() - INTERVAL 5 DAY, 'TEST_FOX_52', 'TestVegaFox', '2k', 'TEST_FOX_51', 'TestSiriusFox', '1d',
   19, 7.5, 0, 0, 0, 'white', '(;GM[1]SZ[19])');

-- house_id 1, the current season. Only `total` reaches the page; the columns are filled so the row reads as real.
INSERT INTO house_points (gold_id, discord_id, house_id, season, played, gold_opponent, rival_house, long_game,
                          victory, even_game, ranked, total, scored_at) VALUES
  ('TEST_PG_1', '900000000000000051', 1, '2026-2027', 1, 2, 0, 2, 3, 1, 2, 11, NOW()),
  ('TEST_PG_2', '900000000000000051', 1, '2026-2027', 1, 0, 0, 0, 0, 1, 2,  4, NOW()),
  ('TEST_PG_4', '900000000000000051', 1, '2026-2027', 1, 2, 0, 0, 3, 1, 0,  4, NOW());

COMMIT;
