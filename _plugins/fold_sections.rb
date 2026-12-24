# 계산기 본문(#guide)을 h2 마다 접는 칸(<details class="fold">)으로 나눈다. _layouts/calculator.html 에서
#
#   {{ content | fold_sections: "open", page.open }}    핵심 해설 — front matter open 에 적은 h2 id 의 절을 접지 않고 그대로
#        (결과 카드 바로 아래, 처음부터 보이는 본문. 2026-12-24 AdSense '가치가 별로 없는 콘텐츠' 재반려 뒤 사장님 결정:
#        '핵심 2~3개만 펼치기' — 계산기 글의 87% 가 접혀 처음 보이는 글이 400~750자뿐이었다)
#   {{ content | fold_sections: "topics", page.open }}  open 과 자주 묻는 것을 뺀 주제들 — '자세한 설명' 줄 안에 소제목(h3)으로
#        펼친 채 들어간다(칸 안의 칸을 만들지 않는다 — 예전에는 주제마다 작은 접힌 줄이라 두 번 눌러야 글이 보였다)
#   {{ content | fold_sections: "faq" }}      자주 묻는 것 칸 하나 — 결과 아래 목록의 제 줄
#   {{ content | fold_sections: "count", page.open }}   '자세한 설명' 안의 주제 수('자세한 설명 주제 N개')
#   {{ content | fold_sections: "all", page.fold_keep }}   안내 페이지(_layouts/page.html, front matter fold: true) —
#        h2 마다 접는 칸으로, 단 fold_keep 에 적은 id 의 칸은 접지 않고 그대로 둔다(/changes/ 의 표처럼 그 페이지의 주 내용).
#        광고(<aside class="ad">)는 칸과 칸 사이에만 둘 수 있다 — 칸을 끝내고 그 자리에 그대로 나온다(칸 안에 넣지 않는다).
#        맨 위 단계의 <section> 도 칸을 끝내고 그대로 나온다 — 본문이 직접 그린 변경 이력·같이 보는 계산기(/changes/)가
#        앞 칸(자주 묻는 것) 안에 빨려 들지 않게.
#
# 왜: 휴대폰에서 결과 아래의 해설·FAQ 가 스크롤을 1~2만 px 늘렸다(2026-12-02 사장님 요청: '기타 부가적인 내용은
# 아코디언 처리해서 스크롤 줄여줘', 이어서 'PC에서도 접어줘'). 그다음 '명확하고 직관적이며 단순한 구성으로'(2026-12-11)에
# 따라 결과 아래 줄을 다섯으로 묶었다 — 본문 주제들은 '자세한 설명' 한 줄 안의 작은 접힌 줄이 되고, 자주 묻는 것만 제 줄이다.
#
# · 맨 위 단계의 <h2 …>…</h2> 에서만 자른다(속성·안쪽 마크업 그대로, 다른 요소 안에 든 h2 는 건드리지 않는다).
#   첫 h2 앞의 글은 접지 않는다('topics' 맨 앞). h2 는 id 그대로 <summary> 안에 둔다 — 본문·다른 쪽 링크(#faq, /severance/#ordinary)와
#   제목 차례가 그대로다. 접힌 칸 안의 자리로 가는 링크는 assets/js/fold.js 가 바깥 칸까지 열고 그 자리로 옮긴다.
# · '자주 묻는' 이 든 h2 가 자주 묻는 것 칸이다(제목 옆에 질문 수 '질문 5개' — h3 수).
#   제목과 표시 사이에 빈칸 하나를 둔다(화면에는 flex 간격만 보이고, 글만 읽는 도구는 '자주 묻는 것 질문 4개' 로 읽는다).
# · 광고(<aside class="ad …">)는 본문에 두지 않는다 — 접는 칸 안의 광고는 AdSense 정책 위반이고, 계산기 광고는 레이아웃이
#   목록 뒤에 하나만 둔다. 본문에서 광고를 만나면 빌드를 멈춘다(조용히 칸 안에 들어가거나 사라지지 않게).
# 안내 페이지는 "all" 만 쓴다(2026-12-11 '단순한 구성으로' — 그 전에는 안내 페이지 본문을 접지 않았다). docs/CALCULATORS.md 의 '접는 칸'.
module Jekyll
  module FoldSections
    VOID = %w[area base br col embed hr img input link meta param source track wbr].freeze
    RAW = %w[script style textarea].freeze
    TAG = %r{<!--.*?-->|<(/?)([a-zA-Z][a-zA-Z0-9-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*?(/?)>}m

    # 맨 위 단계 덩어리로 나눈다 → [[:text, html] | [:el, html, 태그 이름, 여는 태그]]
    # 닫는 태그를 생략한 요소(<li> 등)는 바깥 요소가 닫힐 때 같이 닫힌 것으로 본다.
    def self.chunks(html)
      out = []
      stack = []
      el_start = nil
      opener = nil
      last = 0
      pos = 0
      while (m = TAG.match(html, pos))
        pos = m.end(0)
        next if m[0].start_with?("<!--")

        closing = m[1] == "/"
        name = m[2].downcase
        if closing
          i = stack.rindex(name)
          next unless i

          stack.slice!(i..)
          if stack.empty? && el_start
            out << [:el, html[el_start...pos], opener[:name], opener[:tag]]
            el_start = nil
            last = pos
          end
          next
        end
        if stack.empty?
          out << [:text, html[last...m.begin(0)]] if m.begin(0) > last
          el_start = m.begin(0)
          opener = { name: name, tag: m[0] }
        end
        if VOID.include?(name) || m[3] == "/"
          if stack.empty?
            out << [:el, html[el_start...pos], name, m[0]]
            el_start = nil
            last = pos
          end
          next
        end
        if RAW.include?(name)
          close = html.index(%r{</#{name}\s*>}i, pos)
          pos = close ? close + html[close..][%r{\A</#{name}\s*>}i].length : html.length
          if stack.empty?
            out << [:el, html[el_start...pos], name, m[0]]
            el_start = nil
            last = pos
          end
          next
        end
        stack << name
      end
      out << [:text, html[(el_start || last)..]] if (el_start || last) < html.length
      out
    end

    def self.ad?(chunk)
      chunk[0] == :el && chunk[2] == "aside" &&
        chunk[3][/\sclass\s*=\s*["']([^"']*)["']/i, 1].to_s.split.include?("ad")
    end

    def fold_sections(input, mode = "topics", keep = nil)
      html = input.to_s
      parts = FoldSections.chunks(html)
      return FoldSections.all(parts, Array(keep).map(&:to_s)) if mode.to_s == "all"

      intro = []
      sections = []
      parts.each do |c|
        if FoldSections.ad?(c)
          raise ArgumentError, "fold_sections: 계산기 본문에 광고(aside.ad)가 있어요 — 광고는 _layouts/calculator.html 이 목록 뒤에 하나만 넣어요. 본문의 {% include ad.html %} 를 지우세요."
        elsif c[0] == :el && c[2] == "h2"
          sections << { h2: c[1], body: [] }
        elsif sections.empty?
          intro << c[1]
        else
          sections.last[:body] << c
        end
      end
      faq, topics = sections.partition { |x| x[:h2].gsub(/<[^>]*>/, "").include?("자주 묻는") }
      keep = Array(keep).map(&:to_s)
      id_of = ->(x) { x[:h2][/\sid\s*=\s*["']([^"']+)["']/, 1].to_s }
      unknown = keep - sections.map(&id_of)
      raise ArgumentError, "fold_sections: open 에 적은 id #{unknown.join(', ')} 인 h2 가 본문에 없어요" unless unknown.empty?

      opened, topics = topics.partition { |x| keep.include?(id_of.call(x)) }
      case mode.to_s
      when "count" then topics.size.to_s
      when "faq" then faq.map { |x| FoldSections.fold(x, faq: true) }.join
      when "open" then opened.map { |x| x[:h2] + x[:body].map { |c| c[1] }.join }.join
      else intro.join + topics.map { |x| FoldSections.plain(FoldSections.demote(x)) }.join
      end
    end

    # 안내 페이지: 첫 h2 앞의 글 그대로, h2 마다 칸(keep 의 id 는 그대로), 광고·<section> 은 칸 사이에 그대로
    def self.all(parts, keep)
      out = []
      cur = nil
      flush = lambda do
        next unless cur

        id = cur[:h2][/\sid\s*=\s*["']([^"']+)["']/, 1].to_s
        out << (keep.include?(id) ? cur[:h2] + cur[:body].map { |c| c[1] }.join : fold(cur, faq: cur[:h2].gsub(/<[^>]*>/, "").include?("자주 묻는")))
        cur = nil
      end
      parts.each do |c|
        if ad?(c) || (c[0] == :el && c[2] == "section")
          flush.call
          out << "\n" + c[1] + "\n"
        elsif c[0] == :el && c[2] == "h2"
          flush.call
          cur = { h2: c[1], body: [] }
        elsif cur
          cur[:body] << c
        else
          out << c[1]
        end
      end
      flush.call
      out.join
    end

    # '자세한 설명'(h2) 안의 주제 칸: 제목 h2 → h3, 칸 안의 h3~h5 → 한 단계 아래(id·속성 그대로). 제목 차례가 접힌 구조와 같게 —
    # 화면 읽기 프로그램의 제목 목록에서 주제가 '자세한 설명' 의 형제(자주 묻는 것과 같은 단계)로 보이지 않게(2026-12-11 검토)
    def self.demote(sec)
      down = ->(html) { html.gsub(%r{<(/?)h([2-5])\b}i) { "<#{Regexp.last_match(1)}h#{Regexp.last_match(2).to_i + 1}" } }
      { h2: down.call(sec[:h2]), body: sec[:body].map { |c| c.dup.tap { |x| x[1] = down.call(x[1]) } } }
    end

    # '자세한 설명' 안의 주제 — 접지 않고 소제목(h3)과 글 그대로(바깥 줄 하나만 열면 모두 보인다)
    def self.plain(sec)
      %(<section class="topic">\n#{sec[:h2]}\n#{sec[:body].map { |c| c[1] }.join.strip}\n</section>\n)
    end

    def self.fold(sec, faq: false)
      hint = ""
      if faq
        n = sec[:body].count { |c| c[0] == :el && c[2] == "h3" }
        hint = %( <span class="fold-hint">질문 #{n}개</span>) if n.positive?
      end
      body = sec[:body].map { |c| c[1] }.join
      %(<details class="fold">\n<summary>#{sec[:h2]}#{hint}</summary>\n<div class="fold-body">\n#{body.strip}\n</div>\n</details>\n)
    end
  end
end

Liquid::Template.register_filter(Jekyll::FoldSections)
