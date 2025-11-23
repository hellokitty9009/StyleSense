interface SizeAndFitMeterProps {
  score: number; // 0-100
}

export const SizeAndFitMeter = ({ score }: SizeAndFitMeterProps) => {
  // Convert score (0-100) to angle (0-180 degrees for semi-circle)
  const angle = (score / 100) * 180;
  const rotation = angle - 90; // Adjust for SVG rotation (start from left)
  
  // Determine color based on score
  const getColor = () => {
    if (score >= 80) return "hsl(var(--chart-2))"; // green
    if (score >= 60) return "hsl(var(--chart-3))"; // yellow
    return "hsl(var(--chart-1))"; // red
  };

  const getLabel = () => {
    if (score >= 80) return "Excellent Match";
    if (score >= 60) return "Good Match";
    return "Fair Match";
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-48 h-24">
        <svg viewBox="0 0 200 100" className="w-full h-full">
          {/* Red zone (0-60%) */}
          <path
            d="M 10 90 A 80 80 0 0 1 82 24"
            fill="none"
            stroke="hsl(var(--chart-1))"
            strokeWidth="20"
            strokeLinecap="round"
          />
          
          {/* Yellow zone (60-80%) */}
          <path
            d="M 82 24 A 80 80 0 0 1 145 12"
            fill="none"
            stroke="hsl(var(--chart-3))"
            strokeWidth="20"
            strokeLinecap="round"
          />
          
          {/* Green zone (80-100%) */}
          <path
            d="M 145 12 A 80 80 0 0 1 190 90"
            fill="none"
            stroke="hsl(var(--chart-2))"
            strokeWidth="20"
            strokeLinecap="round"
          />
          
          {/* Progress overlay */}
          <path
            d="M 10 90 A 80 80 0 0 1 190 90"
            fill="none"
            stroke={getColor()}
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray={`${(angle / 180) * 251.2} 251.2`}
            opacity="0.8"
            className="transition-all duration-1000 ease-out"
          />
          
          {/* Center dot */}
          <circle cx="100" cy="90" r="8" fill="hsl(var(--foreground))" />
          
          {/* Needle */}
          <line
            x1="100"
            y1="90"
            x2="100"
            y2="20"
            stroke="hsl(var(--foreground))"
            strokeWidth="3"
            strokeLinecap="round"
            transform={`rotate(${rotation} 100 90)`}
            className="transition-transform duration-1000 ease-out"
          />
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
      
      {/* Zone labels */}
      <div className="flex justify-between items-center w-48 mt-3 text-xs">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "hsl(var(--chart-1))" }} />
          <span className="text-muted-foreground">Fair (0-60%)</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "hsl(var(--chart-3))" }} />
          <span className="text-muted-foreground">Good (60-80%)</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "hsl(var(--chart-2))" }} />
          <span className="text-muted-foreground">Excellent (80%+)</span>
        </div>
      </div>
    </div>
  );
};
