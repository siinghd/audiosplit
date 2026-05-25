import SEO from './SEO';
import TaskQueue from './TaskQueue';

const ToolPage = ({
  title,
  description,
  seoTitle,
  seoDescription,
  seoKeywords,
  icon: Icon,
  iconColor = 'from-purple-500 to-pink-500',
  maxWidth = 'max-w-2xl',
  children,
  seoContent,
  infoBanner,
}) => {
  return (
    <>
      <SEO
        title={seoTitle || `${title} Online Free | MediaTools`}
        description={seoDescription || description}
        keywords={seoKeywords}
      />

      <div className={`${maxWidth} mx-auto pt-8`}>
        {/* Back */}
        <a
          href="/"
          className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-700 transition-colors mb-6"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back
        </a>

        {/* Header */}
        <div className="tool-page-header mb-8">
          <div className="flex items-center gap-4">
            {Icon && (
              <div className={`tool-icon-lg bg-gradient-to-br ${iconColor}`}>
                <Icon className="w-7 h-7 text-white" />
              </div>
            )}
            <div>
              <h1 className="text-2xl font-bold text-zinc-900">{title}</h1>
              {description && <p className="text-sm text-zinc-500 mt-1">{description}</p>}
            </div>
          </div>
        </div>

        <TaskQueue />

        {infoBanner && (
          <div className="info-banner mb-6">
            <p className="text-sm text-zinc-600">{infoBanner}</p>
          </div>
        )}

        <div className="glass-card p-6 md:p-8">
          {children}
        </div>

        {seoContent && (
          <div className="mt-10 glass-card p-6 md:p-8">
            {seoContent}
          </div>
        )}
      </div>
    </>
  );
};

export default ToolPage;
