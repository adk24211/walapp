# 해가 바뀌면 달라지는 제목을 _data 에서 채운다.
#
# front matter 에
#   from_data: { title: changes.title, h1: changes.h1 }
# 라고 적으면, 렌더하기 전에 page.title·page.h1 을 site.data.changes.title·h1 값으로 바꾼다.
# 그래야 <title>·og:title·JSON-LD·h1 이 모두 같은 값을 쓴다(jekyll-seo-tag 는 page.title 을 읽는다).
# front matter 의 title 은 자료가 없을 때를 위한 자리일 뿐이고, 자료가 비어 있으면 빌드를 멈춘다 —
# '2027년 1월부터…' 같은 제목이 조용히 예전 값으로 남지 않게.
#
# /changes/ 의 제목은 scripts/calc/changes.mjs 가 날짜를 보고 만든다(1~6월 '…1월에 바뀐', 7~12월 '…1월부터 바뀌는').
Jekyll::Hooks.register :site, :pre_render do |site, _payload|
  site.pages.each do |p|
    map = p.data["from_data"]
    next unless map.is_a?(Hash)

    map.each do |key, path|
      v = site.data.dig(*path.to_s.split("."))
      raise "from_data: #{p.path} 의 #{key} 를 채울 _data 값(#{path})이 없어요. node scripts/calc/build_examples.mjs 를 먼저 돌리세요." if v.nil? || v.to_s.strip.empty?

      p.data[key] = v
    end
  end
end
