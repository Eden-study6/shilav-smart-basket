/** The parents' site itself, live, at phone width. Everything in it can be used. */
export function SiteOnPhone() {
  return (
    <div className="grid justify-items-center gap-x-12 gap-y-6 rounded-panel bg-white ring-1 ring-line p-5 sm:p-8 lg:grid-cols-[1fr_25.5rem] lg:items-center">
      <div className="max-w-md max-lg:text-center">
        <h2 className="text-2xl font-bold sm:text-3xl">ככה הורים רואים את הסל</h2>
        <p className="mt-3 text-base leading-relaxed sm:text-lg">
          רוב ההורים יפתחו את ההודעה בטלפון. זה האתר עצמו, חי: אפשר לגלול, להחליף ילד ולהוסיף
          מוצרים, בדיוק כמו בטלפון.
        </p>
      </div>
      <div className="phone w-full max-w-[25.5rem] rounded-[3.25rem] bg-[#33343a] p-3">
        <iframe
          src="/"
          title="הסל החכם שלי בתצוגת טלפון"
          className="block h-[46rem] max-h-[80dvh] w-full rounded-[2.6rem] bg-white"
        />
      </div>
    </div>
  );
}
