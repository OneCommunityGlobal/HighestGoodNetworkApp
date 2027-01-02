// Missing codes are counted the same way as the "Select All With NO Code" option, so both numbers match.
export default function hasTeamCodeProblem({ isActive, teamCode, teamCodeWarning }) {
  const isMissing = typeof teamCode !== 'string' || !teamCode.trim();
  return isMissing || Boolean(isActive && teamCodeWarning);
}
