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
          {/* Background arc */}
          <path
            d="M 10 90 A 80 80 0 0 1 190 90"
            fill="none"
            stroke="hsl(var(--muted))"
            strokeWidth="20"
            strokeLinecap="round"
          />
          
          {/* Colored segments */}
          <path
            d="M 10 90 A 80 80 0 0 1 70 20"
            fill="none"
            stroke="hsl(var(--chart-1))"
            strokeWidth="20"
            strokeLinecap="round"
            opacity="0.3"
          />
          <path
            d="M 70 20 A 80 80 0 0 1 130 20"
            fill="none"
            stroke="hsl(var(--chart-3))"
            strokeWidth="20"
            strokeLinecap="round"
            opacity="0.3"
          />
          <path
            d="M 130 20 A 80 80 0 0 1 190 90"
            fill="none"
            stroke="hsl(var(--chart-2))"
            strokeWidth="20"
            strokeLinecap="round"
            opacity="0.3"
          />
          
          {/* Progress arc */}
          <path
            d="M 10 90 A 80 80 0 0 1 190 90"
            fill="none"
            stroke={getColor()}
            strokeWidth="20"
            strokeLinecap="round"
            strokeDasharray={`${(angle / 180) * 251.2} 251.2`}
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
    </div>
  );
};
