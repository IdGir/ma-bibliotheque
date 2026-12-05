import { useMemo, useState } from 'react';
import {
  BookOpen,
  Cloud,
  Database,
  Download,
  FolderOpen,
  HelpCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { parseStudentsCsv } from '../engine/csv';
import { ConnectionDiagnostic } from '../storage/StorageAdapter';
import { useAppStore } from '../store/useAppStore';
import { BeltEvent, Role, SCHEMA_VERSION } from '../types/domain';

export function SettingsAndGuidePage() {
  const {
    school,
    events,
    role,
    teacherName,
    syncConfig,
    darkMode,
    setRole,
    setTeacherName,
    updateSyncConfig,
    pickLocalDirectory,
    testRemoteConnection,
    syncNow,
    loadDemoDataset,
    clearAllData,
    exportBackupJson,
    importBackupJson,
    appendEvent,
    appendManyEvents,
    toggleDarkMode,
  } = useAppStore();

  const [diag, setDiag] = useState<ConnectionDiagnostic | null>(null);
  const [diagBusy, setDiagBusy] = useState(false);
  const [dirName, setDirName] = useState('');
  const [csvMsg, setCsvMsg] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupTeacher, setGroupTeacher] = useState('');
  const [activeTab, setActiveTab] = useState<'guide' | 'school' | 'cloud'>('guide');

  const groups = useMemo(() => Object.values(school.groups), [school.groups]);
  const students = useMemo(() => Object.values(school.students).map((s) => s.student), [school.students]);

  async function runConnectionTest() {
    setDiagBusy(true);
    try {
      setDiag(await testRemoteConnection());
    } finally {
      setDiagBusy(false);
    }
  }

  async function handleCsvFile(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    const res = parseStudentsCsv(text, students);
    if (res.errors.length > 0 && res.imported.length === 0) {
      setCsvMsg(res.errors.join(' '));
      return;
    }
    const defaultGroup = groups[0]?.id ?? 'grp-general';
    const newEvents: BeltEvent[] = [];
    if (groups.length === 0) {
      newEvents.push({
        id: `ev-grp-init-${Date.now()}`,
        schemaVersion: SCHEMA_VERSION,
        type: 'group.upsert',
        timestamp: new Date().toISOString(),
        deviceId: 'local',
        author: teacherName,
        payload: { id: defaultGroup, name: 'Groupe principal', teacherName },
      });
    }
    for (const row of res.imported) {
      newEvents.push({
        id: `ev-csv-${row.suggestedId}-${Date.now()}`,
        schemaVersion: SCHEMA_VERSION,
        type: 'student.upsert',
        timestamp: new Date().toISOString(),
        deviceId: 'local',
        author: teacherName,
        payload: {
          id: row.suggestedId,
          firstName: row.firstName,
          lastName: row.lastName,
          birthDate: row.birthDate,
          className: row.className,
          groupId: defaultGroup,
          active: true,
          createdAt: new Date().toISOString(),
        },
      });
    }
    await appendManyEvents(newEvents);
    setCsvMsg(
      `${res.imported.length} élève(s) importé(s). ${
        res.duplicates.length > 0 ? `${res.duplicates.length} doublon/homonyme signalé(s).` : ''
      }`,
    );
  }

  async function createGroup() {
    if (!groupName.trim()) return;
    const id = 'grp-' + Date.now().toString(36);
    await appendEvent({
      type: 'group.upsert',
      payload: {
        id,
        name: groupName.trim(),
        teacherName: groupTeacher.trim() || teacherName,
      },
    });
    setGroupName('');
    setGroupTeacher('');
  }

  function downloadBackup() {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sauvegarde-ceintures-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleBackupImport(file: File | undefined) {
    if (!file) return;
    const count = await importBackupJson(await file.text());
    setCsvMsg(`Sauvegarde restaurée : ${count} événements fusionnés.`);
  }

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Aide &amp; Réglages</h1>
          <p className="text-sm text-slate-600">
            Mode d’emploi simple, gestion des élèves/groupes et réglages avancés ({events.length} enregistrements sur ce poste).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleDarkMode}
            className="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
          >
            {darkMode ? 'Mode clair' : 'Mode sombre'}
          </button>
          {(['guide', 'school', 'cloud'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTab(t)}
              className={`px-4 py-2 rounded-xl text-sm font-bold border ${
                activeTab === t ? 'bg-blue-700 text-white border-blue-700' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              {t === 'guide' ? 'Mode d’emploi & Aide' : t === 'school' ? 'Élèves & Groupes' : 'Nuage & Sauvegarde (Avancé)'}
            </button>
          ))}
        </div>
      </div>

      {/* ONGLET 1 : NUAGE & SAUVEGARDE */}
      {activeTab === 'cloud' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Cloud className="w-5 h-5 text-blue-700" />
              Mode de synchronisation Nuage
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  ['local', 'Local uniquement (IndexedDB)', 'Idéal pour démarrer sans réseau ou tester sur ce poste.'],
                  ['webdav', 'Nextcloud WebDAV (Enseignant)', 'Lecture + écriture directe via mot de passe d’application.'],
                  ['webdav-drop', 'Dépôt public Chromebook (écriture seule)', 'Lien /s/<token> sans mot de passe enseignant.'],
                  ['directory', 'Dossier local synchronisé (PC)', 'Contourne tout blocage CORS via le client Nextcloud PC.'],
                ] as const
              ).map(([m, title, desc]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updateSyncConfig({ mode: m })}
                  className={`text-left p-3.5 rounded-xl border-2 ${
                    syncConfig.mode === m ? 'border-blue-700 bg-blue-50' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="font-bold text-sm text-slate-900">{title}</div>
                  <div className="text-xs text-slate-600 mt-0.5">{desc}</div>
                </button>
              ))}
            </div>

            {syncConfig.mode === 'webdav' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold text-slate-600 mb-1">URL du dossier WebDAV Nextcloud</label>
                  <input
                    type="url"
                    value={syncConfig.webdavUrl}
                    onChange={(e) => updateSyncConfig({ webdavUrl: e.target.value })}
                    placeholder="https://nuage.apps.education.fr/remote.php/dav/files/IDENTIFIANT/CEINTURES-DATA"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Identifiant Nuage</label>
                  <input
                    type="text"
                    value={syncConfig.username}
                    onChange={(e) => updateSyncConfig({ username: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Mot de passe d’application (stocké uniquement sur ce navigateur)
                  </label>
                  <input
                    type="password"
                    value={syncConfig.appPassword}
                    onChange={(e) => updateSyncConfig({ appPassword: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                </div>
              </div>
            )}

            {syncConfig.mode === 'webdav-drop' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Lien de partage « Dépôt de fichiers »</label>
                  <input
                    type="url"
                    value={syncConfig.dropShareUrl}
                    onChange={(e) => updateSyncConfig({ dropShareUrl: e.target.value })}
                    placeholder="https://nuage.apps.education.fr/s/AbCdEf12345"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Mot de passe du partage (optionnel)</label>
                  <input
                    type="password"
                    value={syncConfig.dropPassword}
                    onChange={(e) => updateSyncConfig({ dropPassword: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                </div>
              </div>
            )}

            {syncConfig.mode === 'directory' && (
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-slate-700">
                  {dirName ? `Dossier connecté : ${dirName}` : 'Sélectionnez le dossier Nextcloud synchronisé sur ce PC.'}
                </div>
                <button
                  type="button"
                  onClick={async () => setDirName(await pickLocalDirectory())}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold"
                >
                  <FolderOpen className="w-4 h-4" /> Choisir le dossier Nuage
                </button>
              </div>
            )}

            {syncConfig.mode !== 'local' && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void runConnectionTest()}
                disabled={diagBusy}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 text-white text-sm font-bold hover:bg-blue-800"
              >
                <RefreshCw className={`w-4 h-4 ${diagBusy ? 'animate-spin' : ''}`} /> Tester la connexion Nuage
              </button>
              <button
                type="button"
                onClick={() => void syncNow()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 text-slate-900 text-sm font-semibold hover:bg-slate-200"
              >
                Synchroniser maintenant
              </button>
            </div>
            )}

            {diag && (
              <div
                className={`rounded-xl p-3.5 text-sm border ${
                  diag.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-950' : 'bg-amber-50 border-amber-300 text-amber-950'
                }`}
              >
                <strong>{diag.ok ? 'Test réussi' : 'Attention'} :</strong> {diag.message}
              </div>
            )}
          </div>

          {/* Sauvegarde & Jeu de démo */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-700" />
              Sauvegarde, restauration &amp; formation
            </h2>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={downloadBackup}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700"
              >
                <Download className="w-4 h-4" /> Exporter sauvegarde complète (1 clic)
              </button>
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 text-slate-900 text-sm font-semibold hover:bg-slate-200 cursor-pointer">
                <Upload className="w-4 h-4" /> Importer une sauvegarde JSON
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => void handleBackupImport(e.target.files?.[0])}
                />
              </label>
              <button
                type="button"
                onClick={() => void loadDemoDataset()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 text-blue-900 border border-blue-200 text-sm font-semibold hover:bg-blue-100"
              >
                <Sparkles className="w-4 h-4" /> Charger jeu de démo
              </button>
              <button
                type="button"
                onClick={() => void clearAllData()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-sm font-semibold hover:bg-rose-100"
              >
                <Trash2 className="w-4 h-4" /> Réinitialiser ce poste
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ONGLET 2 : ÉLÈVES & GROUPES */}
      {activeTab === 'school' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Profil utilisateur</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nom affiché (journal d’audit)</label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Rôle sur ce poste</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as Role)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                >
                  <option value="enseignant">Enseignant (modifie son groupe, lit l’école)</option>
                  <option value="direction">Direction (gère élèves, groupes et lecture globale)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Importer les élèves depuis un CSV</h2>
            <p className="text-sm text-slate-600">
              Format attendu : <code className="bg-slate-100 px-1.5 py-0.5 rounded">Nom;Prénom;Classe;Date de naissance</code> (compatible avec <code className="bg-slate-100 px-1.5 py-0.5 rounded">eleves-*.csv</code>).
            </p>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-bold hover:bg-blue-800 cursor-pointer">
              <Upload className="w-4 h-4" /> Choisir un fichier CSV
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => void handleCsvFile(e.target.files?.[0])}
              />
            </label>
            {csvMsg && <div className="text-sm font-semibold text-emerald-800">{csvMsg}</div>}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Groupes de niveau (multi-classes)</h2>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Nom du groupe (ex: Groupe Rouge CE2-CM1)"
                className="flex-1 min-w-52 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={groupTeacher}
                onChange={(e) => setGroupTeacher(e.target.value)}
                placeholder="Enseignant référent"
                className="w-48 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => void createGroup()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold"
              >
                <Plus className="w-4 h-4" /> Créer
              </button>
            </div>
            <ul className="divide-y divide-slate-100 text-sm">
              {groups.map((g) => (
                <li key={g.id} className="py-2 flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{g.name}</span>
                  <span className="text-xs text-slate-500">{g.teacherName}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ONGLET 3 : MODE D'EMPLOI 1 PAGE + DÉPANNAGE + RGPD */}
      {activeTab === 'guide' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-sm text-slate-700">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-700" />
              Mode d’emploi en 10 lignes
            </h2>
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>Importer la liste des élèves en CSV (une seule fois en début d’année).</li>
              <li>Cliquer sur <strong>Imprimer les feuilles</strong>, <strong>Noter les résultats (/15)</strong> ou <strong>Lancer sur Chromebooks</strong> depuis le tableau de bord.</li>
              <li>En <strong>papier</strong> : imprimer le lot PDF (chaque élève reçoit sa ceinture avec son QR code).</li>
              <li>Chronométrer <strong>3 minutes</strong> (15 calculs) puis ramasser les feuilles.</li>
              <li>Passer la pile au photocopieur → un seul PDF multi-pages.</li>
              <li>Glisser le PDF dans <strong>Corriger un scan</strong> → vérifier les cases jaunes → valider.</li>
              <li>En <strong>atelier Chromebook (5 élèves)</strong> : cliquer sur <strong>Lancer sur Chromebooks</strong>, puis ouvrir le lien ou scanner le QR projeté.</li>
              <li>L’élève clique sur son prénom, passe ses 15 calculs hors ligne ; le résultat part automatiquement.</li>
              <li>Les listes par ceinture et fiches élèves se mettent à jour toutes seules (seuil 13/15).</li>
              <li>En cas de réussite, imprimer le diplôme ou orienter vers les cartes A6 / Leitner.</li>
            </ol>
          </div>

          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5 text-sm text-slate-700">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-amber-600" />
                Dépannage express
              </h2>
              <p>
                <strong>Le scan est à l’envers (180°) :</strong> l’application le redresse automatiquement dès qu’elle lit le QR code.
              </p>
              <p>
                <strong>Une feuille a été scannée deux fois :</strong> la clé de déduplication empêche de compter la note en double.
              </p>
              <p>
                <strong>Un élève s’est trompé de prénom sur Chromebook :</strong> ouvrir sa fiche élève et ajouter une correction manuelle tracée.
              </p>
              <p>
                <strong>Le Chromebook n’a plus de wifi :</strong> ne fermez pas la session invité tout de suite ; utilisez « Sauvegarder fichier secours » si besoin.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5 text-sm text-slate-700">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-700" />
                Où sont mes données ? (RGPD)
              </h2>
              <p>
                Toutes les données nominatives restent <strong>uniquement sur votre appareil (IndexedDB)</strong> et, si configuré, dans votre <strong>Nuage Apps Éducation</strong>. Aucun nom d’élève, aucune image scannée et aucune note n’est envoyé à un service d’IA ou serveur externe.
              </p>
              <p>
                Les fichiers sont stockés sous forme d’événements JSON horodatés et auditables. Vous pouvez tout exporter en un clic ou purger un poste à tout moment.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
