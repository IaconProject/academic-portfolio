export function BlogSearchField({
  id,
  label = 'Yazılarda ara',
  defaultValue,
  tone = 'orange',
}: {
  id: string;
  label?: string;
  defaultValue?: string;
  tone?: 'orange' | 'green';
}) {
  return (
    <div className="w-full max-w-[29rem]">
      <label htmlFor={id} className="mb-1.5 block text-base font-bold">
        {label}
      </label>
      <div className="flex rounded-lg border border-blog-field bg-blog-card p-1">
        <input
          id={id}
          name="q"
          type="search"
          defaultValue={defaultValue}
          placeholder="Örneğin madencilik"
          className="blog-focus-ring h-11 min-w-0 flex-1 rounded-md bg-transparent px-3 text-[1.0625rem] text-blog-ink outline-none placeholder:text-blog-muted placeholder:opacity-100"
        />
        <button
          type="submit"
          className={`blog-focus-ring blog-button min-h-11 rounded-md px-5 ${
            tone === 'green' ? 'blog-button--green' : 'blog-button--primary'
          }`}
        >
          Ara
        </button>
      </div>
    </div>
  );
}
