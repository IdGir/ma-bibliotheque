import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Settings, UserCheck, Users } from 'lucide-react';
import { teacherBank } from '../data/banks';
import { useAppStore } from '../store/useAppStore';
import { BeltBadge } from './BeltBadge';

export function ColleaguePicker() {
  const { school, selectColleagueProfile } = useAppStore();

  const beltById = useMemo(() => new Map(teacherBank.belts.map((b) => [b.id, b])), []);
  const groups = useMemo(() => Object.values(school.groups), [school.groups]);
  const activeStudents = useMemo(
    () => Object.values(school.students).filter((s) => s.student.active),
    [school.students],
  );

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-8 space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-100 text-blue-700 mb-1">
          <UserCheck className="w-7 h-7" />
        </div>
        <h1 className="text-3xl font-bold text-slate-900">Bonjour ! Qui êtes-vous ?</h1>
        <p className="text-slate-600 text-base max-w-xl mx-auto">
          Choisissez votre groupe pour afficher directement <strong>vos élèves attribués</strong> et lancer votre séance en un clic.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {groups.map((g) => {
          const members = activeStudents.filter((s) => s.student.groupId === g.id);
          const classes = [...new Set(members.map((m) => m.student.className))].sort();
          const focusBelt = g.beltFocus ? beltById.get(g.beltFocus) : undefined;

          return (
            <button
              key={g.id}
              type="button"
              onClick={() =>
                selectColleagueProfile({
                  role: 'enseignant',
                  teacherName: g.teacherName || g.name,
                  groupId: g.id,
                })
              }
              className="group text-left bg-white rounded-3xl border-2 border-slate-200 hover:border-blue-600 hover:shadow-md p-5 transition-all space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xl font-bold text-slate-900 group-hover:text-blue-700">
                    {g.teacherName || 'Enseignant'}
                  </div>
                  <div className="text-sm font-semibold text-slate-600">{g.name}</div>
                </div>
                <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-blue-700 group-hover:translate-x-0.5 transition-transform shrink-0 mt-1" />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {focusBelt && <BeltBadge belt={focusBelt} size="sm" />}
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-full">
                  <Users className="w-3.5 h-3.5" />
                  {members.length} élève{members.length > 1 ? 's' : ''}
                </span>
              </div>

              {classes.length > 0 && (
                <div className="text-xs text-slate-500">Classes : {classes.join(', ')}</div>
              )}
            </button>
          );
        })}
      </div>

      {/* Carte Direction / Vue complète */}
      <button
        type="button"
        onClick={() =>
          selectColleagueProfile({
            role: 'direction',
            teacherName: 'Direction',
            groupId: 'all',
          })
        }
        className="w-full text-left bg-slate-900 hover:bg-slate-800 text-white rounded-2xl p-5 flex items-center justify-between gap-4 transition-colors"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <div className="font-bold text-lg">Direction / Vue complète de l’école</div>
            <div className="text-xs text-slate-300">
              Voir les {activeStudents.length} élèves, répartir les groupes entre collègues et suivre l’ensemble de l’école.
            </div>
          </div>
        </div>
        <ArrowRight className="w-5 h-5 shrink-0" />
      </button>

      <div className="text-center pt-1">
        <Link
          to="/reglages"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-700"
        >
          <Settings className="w-3.5 h-3.5" /> Importer des élèves (CSV) ou créer des groupes
        </Link>
      </div>
    </div>
  );
}
