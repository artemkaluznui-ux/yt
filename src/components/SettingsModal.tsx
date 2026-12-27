import { GraduationCap, Settings, Volume2, VolumeX, X } from 'lucide-react';
import { getFameRankInfo } from '../game/progression';
import type { PlayerProfile } from '../game/types';
import { FameBadge } from './FameBadge';

interface SettingsModalProps {
  profile: PlayerProfile;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onStartTutorial: () => void;
  onSelectTitle: (title: string) => void;
  onOpenFame: () => void;
  onClose: () => void;
}

export function SettingsModal({
  profile,
  soundEnabled,
  onToggleSound,
  onStartTutorial,
  onSelectTitle,
  onOpenFame,
  onClose,
}: SettingsModalProps) {
  const rank = getFameRankInfo(profile.famePoints || 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3">
      <div className="brawl-panel w-full max-w-xl max-h-[90vh] flex flex-col rounded-3xl bg-gradient-to-b from-[#17204d] to-[#0a1026] overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#0d1436] border-b-[3px] border-[#0b1120]">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-sky-300" />
            <h2 className="font-display text-lg text-white brawl-text">ПРОФИЛЬ И НАСТРОЙКИ</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="brawl-btn w-8 h-8 rounded-xl bg-red-500 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        <div className="sheet-scroll overflow-y-auto p-4 flex flex-col gap-3">
          {/* Player Profile Summary */}
          <div className="brawl-card rounded-2xl p-3 bg-[#121a44] flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-xl text-white brawl-text">{profile.username}</span>
                <FameBadge planetId={rank.planetId} roman={rank.tierRoman} color={rank.color} label={rank.label} />
              </div>
              <div className="text-[11px] font-bold text-white/70 mt-0.5">
                Побед: {profile.wins} · Скинов: {profile.unlockedSkins?.length || 0} · Пинов: {profile.unlockedPins?.length || 0}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenFame}
              className="brawl-btn px-3 py-1.5 rounded-xl bg-gradient-to-b from-purple-500 to-indigo-700 font-display text-xs text-white brawl-text cursor-pointer"
            >
              СЛАВА
            </button>
          </div>

          {/* Sound Toggle & Replay Tutorial */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onToggleSound}
              className={`brawl-btn p-3 rounded-2xl flex items-center justify-center gap-2 font-display text-sm text-white brawl-text cursor-pointer ${
                soundEnabled ? 'bg-gradient-to-b from-emerald-400 to-green-600' : 'bg-slate-700'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              <span>{soundEnabled ? 'ЗВУК ВКЛ' : 'ЗВУК ВЫКЛ'}</span>
            </button>
            <button
              type="button"
              onClick={onStartTutorial}
              className="brawl-btn p-3 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-600 flex items-center justify-center gap-2 font-display text-sm text-white brawl-text cursor-pointer"
            >
              <GraduationCap className="w-5 h-5" />
              <span>ПРОЙТИ ОБУЧЕНИЕ</span>
            </button>
          </div>

          {/* Title Selector */}
          <div className="brawl-card rounded-2xl p-3 bg-[#10183c]">
            <div className="font-display text-xs text-yellow-300 brawl-text mb-2">
              ТИТУЛ ПРОФИЛЯ
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onSelectTitle('')}
                className={`brawl-btn px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  !profile.selectedTitle ? 'bg-sky-500 text-white' : 'bg-[#1a2456] text-white/70'
                }`}
              >
                Без титула
              </button>
              {(profile.unlockedTitles || []).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onSelectTitle(t)}
                  className={`brawl-btn px-2.5 py-1 rounded-lg text-xs font-display cursor-pointer ${
                    profile.selectedTitle === t
                      ? 'bg-gradient-to-b from-yellow-300 to-amber-500 text-white brawl-text'
                      : 'bg-[#1a2456] text-yellow-200'
                  }`}
                >
                  «{t}»
                </button>
              ))}
              {(!profile.unlockedTitles || profile.unlockedTitles.length === 0) && (
                <span className="text-[11px] font-semibold text-white/55 self-center ml-1">
                  Открой титул «Легенда Арены» в Brawl Pass Plus!
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
