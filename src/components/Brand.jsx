/** Logo et nom de l'application ; ramène à l'accueil. */
export default function Brand() {
  return (
    <a className="brand" href="#classeurs" aria-label="SkynlaDex, accueil">
      <img src={`${import.meta.env.BASE_URL}icone.svg`} alt="" width="34" height="34" />
      <b>SkynlaDex</b>
    </a>
  );
}
