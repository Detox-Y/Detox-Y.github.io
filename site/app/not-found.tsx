import { SiteFrame } from "./site-frame";

export default function NotFound() {
  return (
    <SiteFrame>
      <div className="page-heading">
        <h1>找不到这一页</h1>
        <a className="button button-secondary" href="/">返回首页</a>
      </div>
    </SiteFrame>
  );
}
