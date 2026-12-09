// Written-test exercises (épreuve écrite): the questions many concours ask besides the QCM.
// Each part has a model answer and a checklist to mark yourself, like a corrector would.
// Static content only (no backend). npm test runs the SQL answers on an in-memory SQLite and compiles the Java one.

const NOTES_SCHEMA = `ETUDIANT (numEtu, nom, prenom, ville, #codeFil)
FILIERE  (codeFil, libelle)
MATIERE  (codeMat, libelle, coef)
NOTE     (#numEtu, #codeMat, note)`;

const CMD_SCHEMA = `CLIENT   (idClient, nom, ville)
PRODUIT  (idProduit, designation, prix)
COMMANDE (idCmd, dateCmd, #idClient)
LIGNE    (#idCmd, #idProduit, qte)`;

export const ECRIT = [
{
  id: 'sql-notes', cat: 'SQL', min: 30,
  title: 'SQL : gestion des notes',
  context: 'Soit le schéma relationnel suivant (clés primaires en premier, clés étrangères précédées de #). Écris les requêtes SQL demandées.',
  schema: NOTES_SCHEMA,
  parts: [
    { q: 'Afficher le nom et le prénom des étudiants habitant Rabat, triés par nom.',
      sql: `SELECT nom, prenom
FROM ETUDIANT
WHERE ville = 'Rabat'
ORDER BY nom;`,
      check: ['WHERE sur la ville, avec la valeur entre apostrophes', 'ORDER BY nom (ASC par défaut)'] },
    { q: "Afficher le nombre d'étudiants de chaque filière (libellé), y compris les filières sans étudiant.",
      sql: `SELECT F.libelle, COUNT(E.numEtu) AS nb
FROM FILIERE F
LEFT JOIN ETUDIANT E ON E.codeFil = F.codeFil
GROUP BY F.codeFil, F.libelle;`,
      check: ['Jointure sur codeFil', 'LEFT JOIN depuis FILIERE pour garder les filières vides', 'COUNT(E.numEtu) et non COUNT(*), sinon une filière vide compte 1', 'GROUP BY sur la filière'] },
    { q: 'Afficher la moyenne de chaque matière, uniquement pour les matières dont la moyenne dépasse 12.',
      sql: `SELECT M.libelle, AVG(N.note) AS moyenne
FROM MATIERE M
JOIN NOTE N ON N.codeMat = M.codeMat
GROUP BY M.codeMat, M.libelle
HAVING AVG(N.note) > 12;`,
      check: ['AVG(note) avec GROUP BY matière', 'La condition sur la moyenne est dans HAVING, pas dans WHERE'] },
    { q: "Afficher les étudiants qui n'ont aucune note.",
      sql: `SELECT nom, prenom
FROM ETUDIANT E
WHERE NOT EXISTS (SELECT * FROM NOTE N WHERE N.numEtu = E.numEtu);`,
      check: ['NOT EXISTS corrélé, ou NOT IN (SELECT numEtu FROM NOTE), ou LEFT JOIN … WHERE N.numEtu IS NULL', 'La sous-requête est liée à l\'étudiant (N.numEtu = E.numEtu)'] },
    { q: 'Afficher la moyenne pondérée par les coefficients de chaque étudiant.',
      sql: `SELECT E.numEtu, E.nom, SUM(N.note * M.coef) / SUM(M.coef) AS moyenne
FROM ETUDIANT E
JOIN NOTE N ON N.numEtu = E.numEtu
JOIN MATIERE M ON M.codeMat = N.codeMat
GROUP BY E.numEtu, E.nom;`,
      check: ['Double jointure ETUDIANT → NOTE → MATIERE', 'SUM(note × coef) / SUM(coef), et non AVG(note)', 'GROUP BY étudiant'] },
    { q: "Ajouter 1 point à toutes les notes de la matière de code 'BD', sans dépasser 20.",
      sql: `UPDATE NOTE
SET note = note + 1
WHERE codeMat = 'BD' AND note <= 19;`,
      check: ['UPDATE … SET note = note + 1', 'WHERE sur la matière ET sur note <= 19 pour ne pas dépasser 20'] },
  ],
},
{
  id: 'sql-commandes', cat: 'SQL', min: 25,
  title: 'SQL : gestion des commandes',
  context: 'Une entreprise gère ses ventes avec le schéma suivant. Écris les requêtes SQL demandées.',
  schema: CMD_SCHEMA,
  parts: [
    { q: 'Afficher le montant total de chaque commande.',
      sql: `SELECT C.idCmd, SUM(L.qte * P.prix) AS montant
FROM COMMANDE C
JOIN LIGNE L ON L.idCmd = C.idCmd
JOIN PRODUIT P ON P.idProduit = L.idProduit
GROUP BY C.idCmd;`,
      check: ['Le montant = SUM(qte × prix)', 'Jointures LIGNE et PRODUIT', 'GROUP BY commande'] },
    { q: "Afficher les produits qui n'ont jamais été commandés.",
      sql: `SELECT designation
FROM PRODUIT
WHERE idProduit NOT IN (SELECT idProduit FROM LIGNE);`,
      check: ['NOT IN, NOT EXISTS ou LEFT JOIN … IS NULL', 'La sous-requête porte sur LIGNE (les produits commandés)'] },
    { q: 'Afficher le nom des clients ayant passé plus de 2 commandes, avec leur nombre de commandes.',
      sql: `SELECT CL.nom, COUNT(*) AS nbCommandes
FROM CLIENT CL
JOIN COMMANDE C ON C.idClient = CL.idClient
GROUP BY CL.idClient, CL.nom
HAVING COUNT(*) > 2;`,
      check: ['GROUP BY client', 'HAVING COUNT(*) > 2 (pas WHERE)'] },
    { q: 'Afficher le ou les produits les plus chers.',
      sql: `SELECT designation, prix
FROM PRODUIT
WHERE prix = (SELECT MAX(prix) FROM PRODUIT);`,
      check: ['Sous-requête avec MAX(prix)', 'Égalité avec le maximum : renvoie tous les ex aequo (mieux que LIMIT 1)'] },
  ],
},
{
  id: 'merise-mld', cat: 'Merise', min: 20,
  title: 'Merise : du MCD au MLD',
  context: "Règles de gestion : un client (numéro, nom, ville) passe une ou plusieurs commandes. Une commande (numéro, date) est passée par un seul client. Une commande concerne un ou plusieurs produits (référence, désignation, prix), avec une quantité. Un produit peut figurer dans zéro ou plusieurs commandes.",
  parts: [
    { q: 'Donner les cardinalités des deux associations du MCD.',
      text: `CLIENT (1,n) —— PASSER —— (1,1) COMMANDE
COMMANDE (1,n) —— CONCERNER [quantite] —— (0,n) PRODUIT`,
      check: ['PASSER : 1,n côté CLIENT et 1,1 côté COMMANDE', 'CONCERNER : 1,n côté COMMANDE et 0,n côté PRODUIT', 'La quantité est une propriété de l\'association CONCERNER'] },
    { q: 'Traduire ce MCD en modèle logique relationnel (MLD). Souligne les clés primaires, marque les clés étrangères avec #.',
      text: `CLIENT (numClient, nom, ville)
COMMANDE (numCmd, dateCmd, #numClient)
PRODUIT (refProduit, designation, prix)
CONCERNER (#numCmd, #refProduit, quantite)`,
      check: ['Chaque entité devient une table avec sa clé primaire', 'Association 1,1 — 1,n : la clé du client migre dans COMMANDE en clé étrangère', 'Association n — n : nouvelle table CONCERNER, clé primaire = les deux clés étrangères', 'quantite est dans CONCERNER, pas dans COMMANDE ni PRODUIT'] },
  ],
},
{
  id: 'normalisation', cat: 'Merise', min: 15,
  title: 'Normalisation : jusqu\'à la 3FN',
  context: "On stocke les inscriptions dans une seule table :\nINSCRIPTION (numEtu, nomEtu, codeMat, libelleMat, note)\nClé primaire : (numEtu, codeMat).\nDépendances : numEtu → nomEtu ; codeMat → libelleMat ; (numEtu, codeMat) → note.",
  parts: [
    { q: 'En quelle forme normale est cette table ? Justifier.',
      text: `Elle est en 1FN mais pas en 2FN.
Tous les attributs sont atomiques (1FN), mais nomEtu ne dépend que de numEtu et libelleMat
que de codeMat : ce sont des dépendances partielles d'une partie de la clé composée.`,
      check: ['1FN : attributs atomiques', 'Pas 2FN à cause des dépendances partielles (nomEtu, libelleMat)', 'Tu cites les dépendances qui posent problème'] },
    { q: 'Proposer une décomposition en 3FN.',
      text: `ETUDIANT (numEtu, nomEtu)
MATIERE (codeMat, libelleMat)
INSCRIPTION (#numEtu, #codeMat, note)`,
      check: ['Une table par dépendance : ETUDIANT, MATIERE, INSCRIPTION', 'INSCRIPTION garde la clé composée et la note', 'Pas de perte d\'information : on retrouve la table d\'origine par jointure'] },
  ],
},
{
  id: 'algo-notes', cat: 'Algorithmique', min: 15,
  title: 'Algorithme : statistiques sur des notes',
  context: 'Écrire un algorithme qui lit un entier N (N > 0) puis N notes, et affiche la moyenne, la note maximale et le nombre de notes supérieures ou égales à 10.',
  parts: [
    { q: "Écrire l'algorithme.",
      text: `Algorithme Statistiques
Variables N, i, nb : Entier
          note, somme, max : Réel
Début
  Lire(N)
  somme ← 0 ; nb ← 0
  Pour i ← 1 à N Faire
    Lire(note)
    somme ← somme + note
    Si i = 1 OU note > max Alors
      max ← note
    FinSi
    Si note >= 10 Alors
      nb ← nb + 1
    FinSi
  FinPour
  Écrire("Moyenne : ", somme / N)
  Écrire("Maximum : ", max)
  Écrire("Notes >= 10 : ", nb)
Fin`,
      check: ['Variables déclarées avec leur type', 'somme et nb initialisés à 0 avant la boucle', 'max initialisé avec la première note (Si i = 1), pas à 0 par réflexe', 'La division par N est faite après la boucle', 'Une seule boucle suffit'] },
  ],
},
{
  id: 'algo-palindrome', cat: 'Algorithmique', min: 15,
  title: 'Algorithme : palindrome et tri',
  context: 'Deux exercices classiques à écrire en pseudo-code.',
  parts: [
    { q: 'Écrire une fonction EstPalindrome(ch : Chaîne) : Booléen qui renvoie Vrai si la chaîne se lit pareil dans les deux sens (ex. "radar").',
      text: `Fonction EstPalindrome(ch : Chaîne) : Booléen
Variables i, j : Entier
Début
  i ← 1 ; j ← Longueur(ch)
  TantQue i < j Faire
    Si ch[i] ≠ ch[j] Alors
      Retourner Faux
    FinSi
    i ← i + 1 ; j ← j - 1
  FinTantQue
  Retourner Vrai
Fin`,
      check: ['Deux indices : un au début, un à la fin', 'On s\'arrête dès qu\'une différence est trouvée', 'La boucle s\'arrête quand les indices se croisent (i < j)', 'Retourne Vrai seulement après la boucle'] },
    { q: "Écrire une procédure qui trie un tableau T de N entiers par ordre croissant (tri à bulles).",
      text: `Procédure TriBulles(T : Tableau d'entiers, N : Entier)
Variables i, j, tmp : Entier
Début
  Pour i ← 1 à N - 1 Faire
    Pour j ← 1 à N - i Faire
      Si T[j] > T[j + 1] Alors
        tmp ← T[j]
        T[j] ← T[j + 1]
        T[j + 1] ← tmp
      FinSi
    FinPour
  FinPour
Fin`,
      check: ['Deux boucles imbriquées', 'Comparaison de deux cases voisines T[j] et T[j+1]', 'Échange avec une variable temporaire', 'Les bornes ne sortent pas du tableau (j va jusqu\'à N - i)'] },
  ],
},
{
  id: 'reseau-plan', cat: 'Réseaux', min: 15,
  title: "Réseaux : plan d'adressage",
  context: "Une administration dispose du réseau 192.168.10.0/24. Elle veut le découper en 4 sous-réseaux de même taille, un par service.",
  parts: [
    { q: 'Quel masque utiliser ? Combien d\'hôtes par sous-réseau ?',
      text: `4 sous-réseaux = 2^2 → on emprunte 2 bits : /24 + 2 = /26
Masque : 255.255.255.192
Hôtes par sous-réseau : 2^(32-26) - 2 = 64 - 2 = 62`,
      check: ['2 bits empruntés car 2^2 = 4', 'Masque /26 = 255.255.255.192', '62 hôtes (on retire l\'adresse réseau et le broadcast)'] },
    { q: 'Donner pour chaque sous-réseau : adresse réseau, première et dernière adresse utilisable, broadcast.',
      text: `Pas = 256 - 192 = 64
SR1 : 192.168.10.0    hôtes .1   à .62    broadcast 192.168.10.63
SR2 : 192.168.10.64   hôtes .65  à .126   broadcast 192.168.10.127
SR3 : 192.168.10.128  hôtes .129 à .190   broadcast 192.168.10.191
SR4 : 192.168.10.192  hôtes .193 à .254   broadcast 192.168.10.255`,
      check: ['Le pas de 64 est calculé (256 - 192)', 'Les 4 adresses réseau : .0, .64, .128, .192', 'Broadcast = adresse réseau suivante - 1', 'Les plages d\'hôtes excluent réseau et broadcast'] },
  ],
},
{
  id: 'java-compte', cat: 'Java & POO', min: 20,
  title: 'Java : classe Compte et héritage',
  context: "Écrire en Java une classe Compte (numero, solde) et une classe CompteEpargne qui en hérite.",
  parts: [
    { q: "Classe Compte : attributs privés, constructeur, getSolde(), deposer(montant), retirer(montant) qui refuse un retrait supérieur au solde (renvoie false).",
      text: `public class Compte {
    private int numero;
    protected double solde;

    public Compte(int numero, double solde) {
        this.numero = numero;
        this.solde = solde;
    }

    public double getSolde() { return solde; }

    public void deposer(double montant) {
        if (montant > 0) solde += montant;
    }

    public boolean retirer(double montant) {
        if (montant <= 0 || montant > solde) return false;
        solde -= montant;
        return true;
    }
}`,
      check: ['Attributs private (ou protected pour solde, utile à la sous-classe)', 'Constructeur avec this.numero = numero', 'retirer vérifie le solde avant de débiter', 'Méthodes public'] },
    { q: "Classe CompteEpargne : hérite de Compte, ajoute un taux et une méthode ajouterInterets() qui ajoute solde × taux au solde.",
      text: `public class CompteEpargne extends Compte {
    private double taux;

    public CompteEpargne(int numero, double solde, double taux) {
        super(numero, solde);
        this.taux = taux;
    }

    public void ajouterInterets() {
        deposer(solde * taux);
    }
}`,
      check: ['extends Compte', 'super(numero, solde) en première ligne du constructeur', 'Le taux est un nouvel attribut privé', 'Réutilise deposer() ou solde (protected) au lieu de dupliquer le code'] },
  ],
},
];

// self-marking score of one exercise, from the saved checklists ({ "<id>.<part>": { checks: [bool] } })
export const ecritTotal = e => e.parts.reduce((t, p) => t + p.check.length, 0);
export const ecritScore = (e, saved) => e.parts.reduce((t, p, k) => t + (saved[`${e.id}.${k}`]?.checks || []).filter(Boolean).length, 0);
export const ecritRatio = (e, saved) => ecritScore(e, saved) / ecritTotal(e);
export const loadEcrit = () => { try { return JSON.parse(localStorage.getItem('qcm-ecrit')) || {}; } catch { return {}; } };
