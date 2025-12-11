import React from 'react';

const WarningBadge = ({ count, max_warnings = 3 }) => {
  if (count === 0) return (
    <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-bold flex items-center gap-2 border border-green-200 shadow-sm">
      ✅ Good Standing
    </span>
  );

  return (
    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-lg flex items-center gap-3 animate-pulse shadow-sm">
      <span className="text-xl">⚠️</span>
      <div>
        <p className="font-bold text-sm">Account Warning Active</p>
        <p className="text-xs">
          You have {count}/{max_warnings} warnings. 
          {count >= (max_warnings - 1) && " Next violation will result in Demotion/Blacklist."}
        </p>
      </div>
    </div>
  );
};

export default WarningBadge;