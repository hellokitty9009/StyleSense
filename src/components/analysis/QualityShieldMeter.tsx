interface QualityShieldMeterProps {
  score: number; // 0-100
}

export const QualityShieldMeter = ({ score }: QualityShieldMeterProps) => {
  // Calculate fill percentage for the shield
  const fillPercentage = score;
  
  // Determine color based on score
  const getColor = () => {
    if (score >= 80) return "hsl(var(--chart-2))"; // green
    if (score >= 60) return "hsl(var(--chart-3))"; // yellow
    return "hsl(var(--chart-1))"; // red
  };

  const getLabel = () => {
    if (score >= 80) return "High Quality";
    if (score >= 60) return "Good Quality";
    return "Fair Quality";
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-32 h-36">
        <svg viewBox="0 0 100 120" className="w-full h-full">
          <defs>
            <clipPath id="shieldClip">
              <path d="M 50 5 L 90 20 L 90 50 Q 90 90 50 110 Q 10 90 10 50 L 10 20 Z" />
            </clipPath>
            <linearGradient id="fillGradient" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor={getColor()} stopOpacity="1" />
              <stop offset={`${100 - fillPercentage}%`} stopColor={getColor()} stopOpacity="1" />
              <stop offset={`${100 - fillPercentage}%`} stopColor="hsl(var(--muted))" stopOpacity="0.3" />
              <stop offset="100%" stopColor="hsl(var(--muted))" stopOpacity="0.3" />
            </linearGradient>
          </defs>
          
          {/* Shield outline */}
          <path
            d="M 50 5 L 90 20 L 90 50 Q 90 90 50 110 Q 10 90 10 50 L 10 20 Z"
            fill="url(#fillGradient)"
            stroke="hsl(var(--border))"
            strokeWidth="2"
            className="transition-all duration-1000 ease-out"
          />
          
          {/* Shield inner lines for decoration */}
          <path
            d="M 50 15 L 80 27 L 80 50 Q 80 85 50 100 Q 20 85 20 50 L 20 27 Z"
            fill="none"
            stroke="hsl(var(--border))"
            strokeWidth="1"
            opacity="0.3"
          />
          
          {/* Center checkmark when score is high */}
          {score >= 80 && (
            <path
              d="M 35 55 L 45 65 L 65 40"
              fill="none"
              stroke="hsl(var(--background))"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          
          {/* Warning icon when score is low */}
          {score < 60 && (
            <>
              <line
                x1="50"
                y1="45"
                x2="50"
                y2="60"
                stroke="hsl(var(--background))"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle
                cx="50"
                cy="68"
                r="2.5"
                fill="hsl(var(--background))"
              />
            </>
          )}
        </svg>
      </div>
      
      <div className="text-center mt-2">
        <div className="text-3xl font-bold" style={{ color: getColor() }}>
          {score}%
        </div>
        <div className="text-sm text-muted-foreground mt-1">
          {getLabel()}
        </div>
      </div>
    </div>
  );
};
