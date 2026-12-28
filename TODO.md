# À faire

## Important : code vérifiable sur les cartes cadeaux

**Pas encore possible : il faut d'abord le back-end et la base de données.** À faire avant de vendre des cartes en ligne.

Aujourd'hui, n'importe qui peut enregistrer l'image d'une carte sans avoir payé. Rien ne permet de vérifier qu'une carte est vraie, à part l'échange WhatsApp avec l'agence.

- [ ] Générer un code unique par carte, **côté serveur**, seulement une fois le paiement confirmé. Il doit être aléatoire et impossible à deviner (pas de numéro qui se suit).
- [ ] L'enregistrer en base avec la carte : vol, nombre de vols, bénéficiaire, acheteur, date d'expiration (12 mois), statut (valide, utilisée, expirée, annulée).
- [ ] Imprimer le code sur la carte (et un QR code si utile), à la place de la mention « Válida con la confirmación de Parapente Colombia ».
- [ ] Donner à Nathalia un moyen simple de vérifier un code dans l'admin : carte valide ou non, vols restants.
- [ ] Marquer les vols comme utilisés, sans qu'une carte puisse servir deux fois.
- [ ] Limiter les essais de codes, pour qu'on ne puisse pas en chercher un au hasard.
- [ ] Remplacer l'aperçu téléchargeable avant paiement par la carte finale envoyée par email.

Dans le code : dessin de la carte dans `site/src/scripts/gift-card-canvas.ts` (champ `validity`), contrat dans `site/src/lib/api/contracts.ts` (`CreateGiftCardRequest`).
