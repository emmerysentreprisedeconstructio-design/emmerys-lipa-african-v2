# Partie 2 - Tableau de bord artiste : installation

Ce dossier contient la Partie 1 + la Partie 2 déjà intégrées.

1. Copie le contenu dans ton projet (remplace les fichiers de la Partie 1).
2. npm install qrcode
   npm install -D @types/qrcode
3. Supabase > SQL Editor : exécute, dans l'ordre,
   - supabase/migrations/20261128000000_create_profiles.sql  (Partie 1, si pas déjà fait)
   - supabase/migrations/20261128010000_dashboard_part2.sql  (Partie 2)
4. npm run dev

Pour voir le tableau rempli avant la Partie 3, ajoute des transactions de test dans
Supabase > SQL Editor (remplace ID_ARTISTE par ton id dans la table profiles) :

insert into public.transactions (artist_id, client_name, client_phone, client_country, amount, status)
values
  ('ID_ARTISTE', 'Jean Ndayizeye', '+25779123456', 'BI', 25, 'paid'),
  ('ID_ARTISTE', 'Marie Dupont',   '+33612345678',  'FR', 10, 'pending');
