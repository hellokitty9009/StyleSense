interface QualityShieldMeterProps {
  score: number; // 0-100
}

export const QualityShieldMeter = ({ score }: QualityShieldMeterProps) => {
  // Calculate number of filled shields (1-5)
  const filledShields = Math.max(1, Math.min(5, Math.ceil((score / 100) * 5)));
  
  // Determine color based on score
  const getColor = () => {
    if (score >= 71) return "hsl(var(--chart-2))"; // green
    if (score >= 41) return "hsl(var(--chart-3))"; // yellow
    return "hsl(var(--chart-1))"; // red
  };

  const getLabel = () => {
    if (score >= 71) return "High Quality & Authentic";
    if (score >= 41) return "Fair Quality";
    return "Poor Quality";
  };

  // Shield SVG component
  const Shield = ({ filled }: { filled: boolean }) => (
    <svg viewBox="0 0 100 120" className="w-10 h-12">
      <path
        d="M 50 5 L 90 20 L 90 50 Q 90 90 50 110 Q 10 90 10 50 L 10 20 Z"
        fill={filled ? getColor() : "none"}
        stroke={filled ? getColor() : "hsl(var(--muted-foreground))"}
        strokeWidth="3"
        opacity={filled ? 1 : 0.3}
      />
      {filled && score >= 71 && (
        <path
          d="M 35 55 L 45 65 L 65 40"
          fill="none"
          stroke="hsl(var(--background))"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );

  return (
    <div className="flex flex-col items-center">
      {/* Shield rating */}
      <div className="flex gap-2 mb-4">
        {[1, 2, 3, 4, 5].map((index) => (
          <Shield key={index} filled={index <= filledShields} />
        ))}
      </div>
      
      <div className="text-center mb-4">
        <div className="text-3xl font-bold" style={{ color: getColor() }}>
          {score}%
        </div>
        <div className="text-sm text-muted-foreground mt-1">
          {getLabel()}
        </div>
      </div>
      
      {/* Legend */}
      <div className="flex flex-col gap-2 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "hsl(var(--chart-1))" }} />
          <span className="text-muted-foreground">1-2 shields = Poor Quality</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "hsl(var(--chart-3))" }} />
          <span className="text-muted-foreground">3 shields = Fair Quality</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "hsl(var(--chart-2))" }} />
          <span className="text-muted-foreground">4-5 shields = High Quality</span>
        </div>
      </div>
    </div>
  );
};
