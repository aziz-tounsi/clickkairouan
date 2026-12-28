# Click’airouan — Menu Sur Place & Admin Mobile

Application web mobile-first & desktop-responsive pour la carte sur place de **Click’airouan** (données extraites fidèlement de `e-shkoon.com/cart/menu/MTkIluIAy` : 14 catégories, 111 articles avec photos, prix, descriptions et ingrédients exacts), habillée aux couleurs officielles et au logo de **Click’airouan**.

## Lancement

```bash
# Mode développement (API + Vite avec accès mobile sur le réseau local)
npm run dev

# Mode production (build + serveur unifié sur le port 3001)
npm run build
npm start
```

- **Carte client sur place** : `http://localhost:3001/` (ou `/?table=04` pour pré-sélectionner la table via QR code)
- **Espace Admin Mobile** : Menu `≡` en haut à droite → *Espace Admin Mobile*, ou directement `/#admin` (PIN par défaut : `1234`, modifiable dans *Réglages*).

## Fonctionnalités

- **Accueil & Découverte** : Sélecteur de table sur place (`01` à `20` ou comptoir), aperçu rapide des catégories, carrousel *Sélection du moment*, barre flottante translucide avec flou iOS et boutons rebondissants (clic & maintien).
- **Carte complète** : Recherche instantanée, filtres (Best-sellers, Favoris, Prix), 14 catégories, fiche article détaillée avec niveau de sucre/taille, suppléments dynamiques (*Extra*) et note cuisine.
- **Panier & Reçu Thermique** : Passage en caisse sur place (paiement au comptoir/serveur), bouton coulissant ou tactile, suivi d'un reçu papier animé à **tirer vers le bas pour le détacher et le faire tomber**.
- **Admin Mobile complet** : Ajout, modification, duplication, suppression, réorganisation, upload photo depuis appareil photo/galerie mobile, gestion des catégories, suivi des commandes tables en direct et personnalisation de la boutique sauvegardés dans `server/data/menu-db.json`.
