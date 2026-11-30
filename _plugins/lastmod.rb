# sitemap.xml 의 <lastmod> 를 페이지가 실제로 바뀐 날로 채운다.
#
# jekyll-sitemap 은 page.last_modified_at 이 있을 때만 <lastmod> 를 쓰는데, 아무 페이지도 그 값을 갖고 있지 않았다.
# 매일 빌드하는 사이트라 빌드 시각을 넣으면 '매일 바뀜' 이 되어 검색엔진이 믿지 않는다. 그래서 날짜를 이렇게 정한다.
#
#   · 계산기 — changelog 중 오늘(as_of) 이전 날짜의 가장 늦은 날. planned 줄도 날짜가 지나면 센다
#     (1월 1일 빌드에서 요율이 바뀐 계산기만 그날로 바뀐다).
#   · /rates/ — 요율을 마지막으로 확인한 날(rates.json 의 checked_on)
#   · 처리방침·약관처럼 front matter 에 updated 가 있는 문서 — 그날
#   · 홈 — 계산기 날짜 가운데 가장 늦은 날
#
# jekyll-seo-tag 도 같은 값으로 JSON-LD 의 dateModified 를 쓴다.
require "time"

Jekyll::Hooks.register :site, :pre_render do |site, _payload|
  as_of = site.data.dig("examples", "as_of").to_s
  checked = site.data.dig("rates", "checked_on").to_s
  stamp = ->(d) { Time.parse("#{d}T00:00:00+09:00") }
  dates = []

  site.pages.each do |p|
    d = Array(p.data["changelog"])
      .map { |l| l.is_a?(Hash) ? l["date"].to_s : "" }
      .reject(&:empty?)
      .select { |x| as_of.empty? || x <= as_of }
      .max
    if d
      dates << d
      p.data["last_modified_at"] = stamp.(d)
    elsif p.data["updated"]
      p.data["last_modified_at"] = stamp.(p.data["updated"].to_s[0, 10])
    end
  end

  site.pages.each do |p|
    p.data["last_modified_at"] = stamp.(checked) if p.url == "/rates/" && !checked.empty?
    p.data["last_modified_at"] = stamp.(dates.max) if p.url == "/" && dates.any?
  end
end
