import { useState } from "react";

type PlayerRecord = {
  id: string; name?: string; edition?: string; position?: string; overall?: number;
  club?: string; league?: string; nation?: string; rarity?: string;
  cardImageUrl?: string; imageUrl?: string; portraitUrl?: string;
  clubBadgeUrl?: string; nationFlagUrl?: string; leagueBadgeUrl?: string;
  source?: string; sourceUrl?: string; syncedAt?: string;
};
function Asset({ src, alt, className }: { src?: string; alt: string; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return <img className={className} src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}
export default function PlayerDataCard({ player }: { player: PlayerRecord }) {
  const [artworkFailed, setArtworkFailed] = useState(false);
  const artwork = player.cardImageUrl || player.imageUrl || player.portraitUrl;
  const playerName = player.name || "Unknown player";
  return <article className="player-data-card">
    <div className="player-data-art">
      {artwork && !artworkFailed && <img className="player-data-card-image" src={artwork} alt={playerName + " player card"} loading="lazy" referrerPolicy="no-referrer" onError={() => setArtworkFailed(true)} />}
      {(!artwork || artworkFailed) && <div className="player-data-art-fallback"><span>{player.overall ?? "ND"}</span><strong>{player.name.split(/\s+/).map(part => part[0]).slice(0,2).join("").toUpperCase()}</strong><small>ARTWORK UNAVAILABLE</small></div>}
      {player.overall !== undefined && <strong className="player-data-rating">{player.overall}</strong>}
      <span className="player-data-position">{player.position || "—"}</span>
    </div>
    <div className="player-data-details">
      <div className="player-data-title"><div><span className="eyebrow">{player.edition || "EA FC"} · {player.rarity || "PLAYER"}</span><h3>{playerName}</h3></div></div>
      <div className="player-data-club"><Asset src={player.clubBadgeUrl} alt="" className="player-data-badge"/> <span>{player.club || "Club unavailable"}</span></div>
      <div className="player-data-meta">
        <span><Asset src={player.nationFlagUrl} alt="" className="player-data-flag"/>{player.nation || "Nation unavailable"}</span>
        <span><Asset src={player.leagueBadgeUrl} alt="" className="player-data-badge"/>{player.league || "League unavailable"}</span>
      </div>
      <div className="player-data-footer"><small>{player.source || "External source"} · {player.syncedAt ? new Date(player.syncedAt).toLocaleDateString() : "Not synced"}</small>{player.sourceUrl && <a href={player.sourceUrl} target="_blank" rel="noreferrer">Source record ↗</a>}</div>
    </div>
  </article>;
}
